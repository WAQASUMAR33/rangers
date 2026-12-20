import prisma from '@/lib/prisma';
import { requireAuth, ROLES, verifyParentChildAccess } from '@/lib/permissions';
import { ok, forbidden, notFound, serverError } from '@/lib/helpers';

export async function GET(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { ref } = await params;
    const isNumeric = /^\d+$/.test(ref);
    const txRecord = await prisma.paymentTransaction.findFirst({
      where: isNumeric ? { id: Number(ref) } : { transactionRef: ref },
      include: {
        gateway: true,
        voucher: {
          include: {
            student: { include: { class: true, section: true } },
            items: true,
          },
        },
        payment: { include: { receipt: true } },
      },
    });
    if (!txRecord) return notFound('Payment transaction not found');

    if (user.role === ROLES.PARENT) {
      const allowed = await verifyParentChildAccess(user, txRecord.voucher.studentId);
      if (!allowed) return forbidden('Not authorized to view this payment transaction');
    }

    return ok(txRecord);
  } catch (err) {
    return serverError(err, 'Failed to fetch payment transaction');
  }
}
