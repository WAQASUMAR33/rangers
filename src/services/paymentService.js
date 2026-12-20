import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { generateRandomToken } from '@/lib/auth';
import { toPaisa, logAudit } from '@/lib/helpers';
import { recordVoucherPayment } from './feeService';

function getWebhookSecret() {
  return process.env.PAYMENT_WEBHOOK_SECRET || 'rangers-school-sandbox-webhook-secret-2026';
}

export function signWebhookPayload(payloadObj) {
  const canonical = JSON.stringify({
    transactionRef: payloadObj.transactionRef,
    providerTxId: payloadObj.providerTxId,
    amount: Number(payloadObj.amount).toFixed(2),
    currency: payloadObj.currency || 'PKR',
    status: payloadObj.status,
  });
  return crypto.createHmac('sha256', getWebhookSecret()).update(canonical).digest('hex');
}

export function verifyWebhookSignature(payloadObj, providedSignature) {
  if (!providedSignature) return false;
  const expected = signWebhookPayload(payloadObj);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(String(providedSignature), 'hex'));
  } catch {
    return false;
  }
}

/**
 * Initiates an online payment checkout transaction for a voucher.
 */
export async function initiateOnlinePayment({ voucherId, gatewayCode = 'SANDBOX', amount = null, userId = null }) {
  const voucher = await prisma.feeVoucher.findUnique({
    where: { id: Number(voucherId) },
    include: { student: true },
  });
  if (!voucher) throw new Error('Fee voucher not found');
  if (voucher.status === 'PAID' || toPaisa(voucher.balanceAmount) <= 0) {
    throw new Error('This voucher is already paid.');
  }

  const gateway = await prisma.paymentGateway.findUnique({
    where: { code: gatewayCode.toUpperCase() },
  });
  if (!gateway || !gateway.isEnabled) {
    throw new Error(`Payment gateway "${gatewayCode}" is not enabled.`);
  }

  const payAmount = amount != null ? Number(amount) : Number(voucher.balanceAmount);
  if (payAmount <= 0 || toPaisa(payAmount) > toPaisa(voucher.balanceAmount)) {
    throw new Error('Invalid payment amount for this voucher.');
  }

  const transactionRef = `TXN-${Date.now()}-${generateRandomToken(4).toUpperCase()}`;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const checkoutUrl = `${baseUrl}/parent/fees/checkout/${transactionRef}`;

  const txRecord = await prisma.paymentTransaction.create({
    data: {
      transactionRef,
      voucherId: voucher.id,
      gatewayId: gateway.id,
      amount: payAmount,
      currency: 'PKR',
      paymentChannel: gateway.code,
      status: 'INITIATED',
      checkoutUrl,
      providerPayload: {
        mode: gateway.mode,
        gateway: gateway.code,
        voucherNumber: voucher.voucherNumber,
        initiatedByUserId: userId,
      },
    },
    include: {
      gateway: true,
      voucher: { include: { student: true } },
    },
  });

  await logAudit({
    userId,
    action: 'PAYMENT_INITIATED',
    module: 'PAYMENTS',
    recordId: txRecord.id,
    details: { transactionRef, voucherId: voucher.id, gateway: gateway.code, amount: payAmount },
  });

  return txRecord;
}

/**
 * Server-side webhook verification & idempotent reconciliation.
 * Never trusts frontend payment success messages.
 */
export async function processPaymentWebhook(payload, signature) {
  const { transactionRef, providerTxId, amount, currency = 'PKR', status, failureReason = null } = payload;

  if (!transactionRef || !status) {
    return { ok: false, statusCode: 400, message: 'Missing transactionRef or status' };
  }

  // 1. Verify provider HMAC signature
  if (!verifyWebhookSignature(payload, signature)) {
    return { ok: false, statusCode: 401, message: 'Invalid webhook signature' };
  }

  const txRecord = await prisma.paymentTransaction.findUnique({
    where: { transactionRef },
    include: { gateway: true, voucher: true, payment: true },
  });

  if (!txRecord) {
    return { ok: false, statusCode: 404, message: 'Payment transaction not found' };
  }

  // 2. Idempotency check — if already verified, return success without double-recording!
  if (txRecord.status === 'VERIFIED' && txRecord.payment) {
    return {
      ok: true,
      idempotent: true,
      message: 'Transaction already verified and reconciled',
      transaction: txRecord,
    };
  }

  // 3. Validate currency & exact amount match
  if (currency !== txRecord.currency) {
    await prisma.paymentTransaction.update({
      where: { id: txRecord.id },
      data: { status: 'FAILED', failureReason: 'Currency mismatch', webhookPayload: payload },
    });
    return { ok: false, statusCode: 400, message: 'Currency mismatch' };
  }

  if (toPaisa(amount) !== toPaisa(txRecord.amount)) {
    await prisma.paymentTransaction.update({
      where: { id: txRecord.id },
      data: {
        status: 'FAILED',
        failureReason: `Amount mismatch: expected ${txRecord.amount}, received ${amount}`,
        webhookPayload: payload,
      },
    });
    return { ok: false, statusCode: 400, message: 'Amount mismatch detected' };
  }

  // 4. Handle failed / cancelled statuses — NEVER mark voucher as PAID
  const normalizedStatus = String(status).toUpperCase();
  if (normalizedStatus === 'FAILED' || normalizedStatus === 'CANCELLED') {
    const updated = await prisma.paymentTransaction.update({
      where: { id: txRecord.id },
      data: {
        providerTxId: providerTxId || txRecord.providerTxId,
        status: normalizedStatus,
        failureReason: failureReason || `Payment ${normalizedStatus.toLowerCase()} by provider`,
        webhookPayload: payload,
      },
    });
    await logAudit({
      action: `PAYMENT_${normalizedStatus}`,
      module: 'PAYMENTS',
      recordId: txRecord.id,
      details: { transactionRef, status: normalizedStatus, failureReason },
    });
    return { ok: true, message: `Transaction marked as ${normalizedStatus}`, transaction: updated };
  }

  if (normalizedStatus !== 'SUCCESS' && normalizedStatus !== 'VERIFIED') {
    return { ok: false, statusCode: 400, message: `Unsupported webhook status: ${status}` };
  }

  // 5. Verified successful payment — reconcile voucher, ledger & receipt
  const updatedTx = await prisma.paymentTransaction.update({
    where: { id: txRecord.id },
    data: {
      providerTxId: providerTxId || `PRV-${Date.now()}`,
      status: 'VERIFIED',
      verifiedAt: new Date(),
      webhookPayload: payload,
    },
  });

  const paymentMethod = ['JAZZCASH', 'EASYPAISA', 'CARD'].includes(txRecord.gateway.code)
    ? txRecord.gateway.code
    : 'ONLINE';

  const reconciliation = await recordVoucherPayment({
    voucherId: txRecord.voucherId,
    amount: Number(txRecord.amount),
    paymentMethod,
    transactionRef: updatedTx.providerTxId || updatedTx.transactionRef,
    paymentDate: new Date(),
    remarks: `Online payment via ${txRecord.gateway.name} (${txRecord.transactionRef})`,
    paymentTransactionId: updatedTx.id,
  });

  await logAudit({
    action: 'PAYMENT_RECONCILED',
    module: 'PAYMENTS',
    recordId: txRecord.id,
    details: {
      transactionRef,
      voucherId: txRecord.voucherId,
      receiptNumber: reconciliation.receipt.receiptNumber,
      amount: Number(txRecord.amount),
    },
  });

  return {
    ok: true,
    message: 'Payment verified and reconciled successfully',
    transaction: updatedTx,
    reconciliation,
  };
}
