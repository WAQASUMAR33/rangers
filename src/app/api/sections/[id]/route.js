import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const sectionId = Number(id);
    const existing = await prisma.section.findUnique({ where: { id: sectionId } });
    if (!existing) return notFound('Section not found');

    const body = await request.json();
    const updated = await prisma.section.update({
      where: { id: sectionId },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.capacity ? { capacity: Number(body.capacity) } : {}),
        ...(body.classTeacherId !== undefined
          ? { classTeacherId: body.classTeacherId ? Number(body.classTeacherId) : null }
          : {}),
        ...(body.status ? { status: body.status } : {}),
      },
      include: { class: true, classTeacher: true },
    });

    await logAudit({ userId: user.id, action: 'SECTION_UPDATED', module: 'ACADEMICS', recordId: sectionId, details: body });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update section');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const sectionId = Number(id);
    const count = await prisma.student.count({ where: { sectionId } });
    if (count > 0) return badRequest('Cannot delete section with enrolled students.');

    await prisma.section.delete({ where: { id: sectionId } });
    await logAudit({ userId: user.id, action: 'SECTION_DELETED', module: 'ACADEMICS', recordId: sectionId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete section');
  }
}
