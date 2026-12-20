import prisma from '@/lib/prisma';
import { requireAuth, ROLES, verifyParentChildAccess } from '@/lib/permissions';
import { ok, created, badRequest, forbidden, notFound, serverError } from '@/lib/helpers';
import { initiateOnlinePayment } from '@/services/paymentService';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);
    if (error) return error;

    const gateways = await prisma.paymentGateway.findMany({
      where: { isEnabled: true },
      orderBy: { id: 'asc' },
    });
    return ok(gateways);
  } catch (err) {
    return serverError(err, 'Failed to load payment gateways');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const body = await request.json();
    const { voucherId, gatewayCode = 'SANDBOX', amount = null } = body;
    if (!voucherId) return badRequest('voucherId is required');

    const voucher = await prisma.feeVoucher.findUnique({ where: { id: Number(voucherId) } });
    if (!voucher) return notFound('Voucher not found');

    if (user.role === ROLES.PARENT) {
      const allowed = await verifyParentChildAccess(user, voucher.studentId);
      if (!allowed) return forbidden('You can only pay vouchers for your linked children.');
    }

    const txRecord = await initiateOnlinePayment({
      voucherId: voucher.id,
      gatewayCode,
      amount,
      userId: user.id,
    });

    return created(txRecord, 'Payment checkout initiated');
  } catch (err) {
    return badRequest(err.message || 'Failed to initiate online payment');
  }
}
