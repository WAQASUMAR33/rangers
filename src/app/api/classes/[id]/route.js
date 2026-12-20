import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const classId = Number(id);
    const existing = await prisma.class.findUnique({ where: { id: classId } });
    if (!existing) return notFound('Class not found');

    const body = await request.json();
    const updated = await prisma.class.update({
      where: { id: classId },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.code ? { code: body.code.toUpperCase() } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.maxCapacity ? { maxCapacity: Number(body.maxCapacity) } : {}),
        ...(body.displayOrder !== undefined ? { displayOrder: Number(body.displayOrder) } : {}),
        ...(body.status ? { status: body.status } : {}),
      },
    });

    await logAudit({ userId: user.id, action: 'CLASS_UPDATED', module: 'ACADEMICS', recordId: classId, details: body });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update class');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const classId = Number(id);
    const studentCount = await prisma.student.count({ where: { classId } });
    if (studentCount > 0) {
      return badRequest('Cannot delete class with enrolled students.');
    }

    await prisma.section.deleteMany({ where: { classId } });
    await prisma.class.delete({ where: { id: classId } });
    await logAudit({ userId: user.id, action: 'CLASS_DELETED', module: 'ACADEMICS', recordId: classId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete class');
  }
}
