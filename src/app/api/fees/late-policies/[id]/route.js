import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const policyId = Number(id);
    const existing = await prisma.lateFeePolicy.findUnique({ where: { id: policyId } });
    if (!existing) return notFound('Late fee policy not found');

    const body = await request.json();

    const updated = await prisma.$transaction(async (tx) => {
      if (body.isDefault === true) {
        await tx.lateFeePolicy.updateMany({ where: { id: { not: policyId } }, data: { isDefault: false } });
      }
      return tx.lateFeePolicy.update({
        where: { id: policyId },
        data: {
          ...(body.name ? { name: body.name.trim() } : {}),
          ...(body.graceDays !== undefined ? { graceDays: Number(body.graceDays) } : {}),
          ...(body.fineType ? { fineType: body.fineType } : {}),
          ...(body.fineValue !== undefined ? { fineValue: Number(body.fineValue) } : {}),
          ...(body.maxLateFee !== undefined ? { maxLateFee: body.maxLateFee !== '' && body.maxLateFee !== null ? Number(body.maxLateFee) : null } : {}),
          ...(body.isDefault !== undefined ? { isDefault: Boolean(body.isDefault) } : {}),
          ...(body.status ? { status: body.status } : {}),
        },
      });
    });

    await logAudit({ userId: user.id, action: 'LATE_POLICY_UPDATED', module: 'FEES', recordId: policyId, details: body });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update late fee policy');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const policyId = Number(id);
    const voucherCount = await prisma.feeVoucher.count({ where: { lateFeePolicyId: policyId } });
    if (voucherCount > 0) {
      return badRequest('Cannot delete late fee policy referenced by existing vouchers. Deactivate it instead.');
    }

    await prisma.lateFeePolicy.delete({ where: { id: policyId } });
    await logAudit({ userId: user.id, action: 'LATE_POLICY_DELETED', module: 'FEES', recordId: policyId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete late fee policy');
  }
}
