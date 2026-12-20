import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES, verifyParentChildAccess } from '@/lib/permissions';
import { ok, badRequest, forbidden, notFound, serverError, logAudit } from '@/lib/helpers';

export async function GET(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const voucher = await prisma.feeVoucher.findUnique({
      where: { id: Number(id) },
      include: {
        student: { include: { class: true, section: true, category: true } },
        academicYear: true,
        lateFeePolicy: true,
        items: { include: { feeHead: true } },
        payments: {
          include: { receipt: true, recordedBy: { select: { fullName: true } } },
          orderBy: { paymentDate: 'desc' },
        },
      },
    });
    if (!voucher) return notFound('Fee voucher not found');

    if (user.role === ROLES.PARENT) {
      const allowed = await verifyParentChildAccess(user, voucher.studentId);
      if (!allowed) return forbidden('You are not authorized to view this voucher.');
    }

    return ok(voucher);
  } catch (err) {
    return serverError(err, 'Failed to load voucher details');
  }
}

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const voucherId = Number(id);
    const existing = await prisma.feeVoucher.findUnique({ where: { id: voucherId } });
    if (!existing) return notFound('Fee voucher not found');

    const body = await request.json();
    const updated = await prisma.feeVoucher.update({
      where: { id: voucherId },
      data: {
        ...(body.dueDate ? { dueDate: new Date(`${body.dueDate}T00:00:00.000Z`) } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.instructions !== undefined ? { instructions: body.instructions } : {}),
      },
    });

    await logAudit({ userId: user.id, action: 'VOUCHER_UPDATED', module: 'FEES', recordId: voucherId, details: body });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update voucher');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const voucherId = Number(id);
    const paymentCount = await prisma.feePayment.count({ where: { voucherId } });
    if (paymentCount > 0) {
      return badRequest('Cannot delete a voucher that already has recorded payments. Cancel or adjust it instead.');
    }

    await prisma.feeVoucher.delete({ where: { id: voucherId } });
    await logAudit({ userId: user.id, action: 'VOUCHER_DELETED', module: 'FEES', recordId: voucherId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete voucher');
  }
}
