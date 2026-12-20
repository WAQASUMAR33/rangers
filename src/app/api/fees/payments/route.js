import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, manualPaymentSchema } from '@/lib/validation';
import { recordVoucherPayment } from '@/services/feeService';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const paymentMethod = searchParams.get('paymentMethod');

    const payments = await prisma.feePayment.findMany({
      where: { ...(paymentMethod ? { paymentMethod } : {}) },
      include: {
        student: { select: { id: true, fullName: true, admissionNumber: true, class: { select: { name: true } } } },
        voucher: { select: { id: true, voucherNumber: true, billingMonth: true, status: true, balanceAmount: true } },
        receipt: true,
        recordedBy: { select: { fullName: true } },
      },
      orderBy: { paymentDate: 'desc' },
      take: 150,
    });

    return ok(payments);
  } catch (err) {
    return serverError(err, 'Failed to fetch payments');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(manualPaymentSchema, body);
    if (errors) return badRequest(message, errors);

    const result = await recordVoucherPayment({
      voucherId: data.voucherId,
      amount: data.amount,
      paymentMethod: data.paymentMethod,
      transactionRef: data.transactionRef || null,
      paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
      remarks: data.remarks || null,
      recordedById: user.id,
    });

    await logAudit({
      userId: user.id,
      action: 'MANUAL_PAYMENT_RECORDED',
      module: 'FEES',
      recordId: result.payment.id,
      details: {
        voucherId: data.voucherId,
        amount: data.amount,
        method: data.paymentMethod,
        receiptNumber: result.receipt.receiptNumber,
      },
    });

    return created(result, `Payment recorded. Receipt #${result.receipt.receiptNumber} generated.`);
  } catch (err) {
    return badRequest(err.message || 'Failed to record payment');
  }
}
