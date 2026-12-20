import prisma from '@/lib/prisma';
import { requireAuth, ROLES, verifyParentChildAccess } from '@/lib/permissions';
import { ok, badRequest, forbidden, notFound, serverError } from '@/lib/helpers';
import { signWebhookPayload, processPaymentWebhook } from '@/services/paymentService';

/**
 * Sandbox checkout simulator (active ONLY when PAYMENT_MODE === 'sandbox').
 * Simulates provider callback by signing the payload server-side with the webhook secret
 * and executing the exact same `processPaymentWebhook` verification & reconciliation flow.
 */
export async function POST(request) {
  try {
    if ((process.env.PAYMENT_MODE || 'sandbox') !== 'sandbox') {
      return forbidden('Sandbox payment simulation is disabled in production mode.');
    }

    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { transactionRef, outcome = 'SUCCESS' } = await request.json();
    if (!transactionRef) return badRequest('transactionRef is required');

    const txRecord = await prisma.paymentTransaction.findUnique({
      where: { transactionRef },
      include: { voucher: true },
    });
    if (!txRecord) return notFound('Transaction not found');

    if (user.role === ROLES.PARENT) {
      const allowed = await verifyParentChildAccess(user, txRecord.voucher.studentId);
      if (!allowed) return forbidden('Not authorized for this transaction');
    }

    const webhookPayload = {
      transactionRef: txRecord.transactionRef,
      providerTxId: `SBX-${Date.now()}`,
      amount: Number(txRecord.amount),
      currency: txRecord.currency,
      status: outcome, // SUCCESS | FAILED | CANCELLED
      failureReason: outcome === 'SUCCESS' ? null : `Simulated ${outcome} in Sandbox`,
    };

    const signature = signWebhookPayload(webhookPayload);
    const result = await processPaymentWebhook(webhookPayload, signature);

    if (!result.ok) {
      return badRequest(result.message);
    }

    return ok({
      status: result.transaction?.status,
      receiptNumber: result.reconciliation?.receipt?.receiptNumber || null,
      receiptId: result.reconciliation?.receipt?.id || null,
      message: result.message,
    });
  } catch (err) {
    return serverError(err, 'Sandbox checkout failed');
  }
}
