import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const catId = Number(id);
    const existing = await prisma.studentCategory.findUnique({ where: { id: catId } });
    if (!existing) return notFound('Student category not found');

    const body = await request.json();
    const dType = body.discountType || existing.discountType;
    const dVal = body.discountValue !== undefined ? Number(body.discountValue) : Number(existing.discountValue);
    if (dVal < 0) return badRequest('Discount value cannot be negative.');
    if (dType === 'PERCENTAGE' && dVal > 100) return badRequest('Percentage discount cannot exceed 100%.');

    const updated = await prisma.studentCategory.update({
      where: { id: catId },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        discountType: dType,
        discountValue: dVal,
        ...(body.status ? { status: body.status } : {}),
      },
    });

    await logAudit({ userId: user.id, action: 'CATEGORY_UPDATED', module: 'CATEGORIES', recordId: catId, details: body });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update category');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const catId = Number(id);
    const refCount = await prisma.student.count({ where: { categoryId: catId } });
    if (refCount > 0) {
      return badRequest('Cannot delete category referenced by students. Deactivate it instead.');
    }

    await prisma.studentCategory.delete({ where: { id: catId } });
    await logAudit({ userId: user.id, action: 'CATEGORY_DELETED', module: 'CATEGORIES', recordId: catId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete category');
  }
}
