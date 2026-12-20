import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const headId = Number(id);
    const existing = await prisma.feeHead.findUnique({ where: { id: headId } });
    if (!existing) return notFound('Fee head not found');

    const body = await request.json();
    const updated = await prisma.feeHead.update({
      where: { id: headId },
      data: {
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(body.code ? { code: body.code.trim().toUpperCase() } : {}),
        ...(body.description !== undefined ? { description: body.description || null } : {}),
        ...(body.defaultAmount !== undefined ? { defaultAmount: Number(body.defaultAmount) } : {}),
        ...(body.feeType ? { feeType: body.feeType } : {}),
        ...(body.frequency ? { frequency: body.frequency } : {}),
        ...(body.status ? { status: body.status } : {}),
      },
    });

    await logAudit({ userId: user.id, action: 'FEE_HEAD_UPDATED', module: 'FEES', recordId: headId, details: body });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update fee head');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const headId = Number(id);
    const [structCount, voucherCount] = await Promise.all([
      prisma.feeStructureItem.count({ where: { feeHeadId: headId } }),
      prisma.feeVoucherItem.count({ where: { feeHeadId: headId } }),
    ]);
    if (structCount > 0 || voucherCount > 0) {
      return badRequest('Cannot delete fee head referenced by fee structures or vouchers. Deactivate it instead.');
    }

    await prisma.feeHead.delete({ where: { id: headId } });
    await logAudit({ userId: user.id, action: 'FEE_HEAD_DELETED', module: 'FEES', recordId: headId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete fee head');
  }
}
