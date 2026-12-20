import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const subId = Number(id);
    const existing = await prisma.subject.findUnique({ where: { id: subId } });
    if (!existing) return notFound('Subject not found');

    const body = await request.json();
    const updated = await prisma.subject.update({
      where: { id: subId },
      data: {
        ...(body.name ? { name: body.name.trim() } : {}),
        ...(body.code ? { code: body.code.trim().toUpperCase() } : {}),
        ...(body.classId !== undefined ? { classId: body.classId ? Number(body.classId) : null } : {}),
        ...(body.status ? { status: body.status } : {}),
      },
    });
    await logAudit({ userId: user.id, action: 'SUBJECT_UPDATED', module: 'ACADEMICS', recordId: subId });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update subject');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const subId = Number(id);
    await prisma.subject.delete({ where: { id: subId } });
    await logAudit({ userId: user.id, action: 'SUBJECT_DELETED', module: 'ACADEMICS', recordId: subId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Cannot delete subject referenced by exams or diary entries');
  }
}
