import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, conflict, notFound, serverError, logAudit } from '@/lib/helpers';
import { validateBody, staffCategorySchema } from '@/lib/validation';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const catId = Number(id);
    const existing = await prisma.staffCategory.findUnique({ where: { id: catId } });
    if (!existing) return notFound('Staff category not found');

    const body = await request.json();
    const payload = {
      name: body.name ?? existing.name,
      code: body.code ?? existing.code,
      description: body.description !== undefined ? body.description : existing.description,
      status: body.status ?? existing.status,
    };

    const { data, errors, message } = validateBody(staffCategorySchema, payload);
    if (errors) return badRequest(message, errors);

    const normalizedCode = data.code.toUpperCase();
    const dup = await prisma.staffCategory.findFirst({
      where: {
        id: { not: catId },
        OR: [{ name: data.name }, { code: normalizedCode }],
      },
    });
    if (dup) {
      return conflict(
        dup.code === normalizedCode
          ? `Staff category code "${normalizedCode}" already exists.`
          : `Staff category "${data.name}" already exists.`
      );
    }

    const updated = await prisma.staffCategory.update({
      where: { id: catId },
      data: {
        name: data.name,
        code: normalizedCode,
        description: data.description || null,
        status: data.status || existing.status,
      },
      include: {
        _count: {
          select: {
            staff: { where: { deletedAt: null } },
          },
        },
      },
    });

    await logAudit({
      userId: user.id,
      action: 'STAFF_CATEGORY_UPDATED',
      module: 'STAFF_CATEGORIES',
      recordId: catId,
      details: { name: updated.name, code: updated.code, status: updated.status },
    });

    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update staff category');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const catId = Number(id);
    const existing = await prisma.staffCategory.findUnique({ where: { id: catId } });
    if (!existing) return notFound('Staff category not found');

    const refCount = await prisma.teacher.count({
      where: { staffCategoryId: catId, deletedAt: null },
    });
    if (refCount > 0) {
      return badRequest('Cannot delete staff category assigned to active staff members. Deactivate it instead.');
    }

    await prisma.staffCategory.delete({ where: { id: catId } });

    await logAudit({
      userId: user.id,
      action: 'STAFF_CATEGORY_DELETED',
      module: 'STAFF_CATEGORIES',
      recordId: catId,
      details: { name: existing.name, code: existing.code },
    });

    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete staff category');
  }
}
