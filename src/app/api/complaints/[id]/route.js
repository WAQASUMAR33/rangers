import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES } from '@/lib/permissions';
import { ok, forbidden, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { id } = await params;
    const cid = Number(id);
    const existing = await prisma.studentComplaint.findUnique({ where: { id: cid } });
    if (!existing) return notFound('Complaint not found');
    if (user.role === ROLES.TEACHER && existing.teacherId !== user.teacher?.id) {
      return forbidden('You can only edit complaints you created');
    }

    const body = await request.json();
    const updated = await prisma.studentComplaint.update({
      where: { id: cid },
      data: {
        ...(body.categoryId ? { categoryId: Number(body.categoryId) } : {}),
        ...(body.description ? { description: body.description.trim() } : {}),
        ...(body.status ? { status: body.status } : {}),
        ...(body.resolution !== undefined ? { resolution: body.resolution || null } : {}),
      },
    });
    await logAudit({ userId: user.id, action: 'COMPLAINT_UPDATED', module: 'COMPLAINTS', recordId: cid });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update complaint');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { id } = await params;
    const cid = Number(id);
    const existing = await prisma.studentComplaint.findUnique({ where: { id: cid } });
    if (!existing) return notFound('Complaint not found');
    if (user.role === ROLES.TEACHER && existing.teacherId !== user.teacher?.id) {
      return forbidden('You can only delete complaints you created');
    }

    await prisma.studentComplaint.delete({ where: { id: cid } });
    await logAudit({ userId: user.id, action: 'COMPLAINT_DELETED', module: 'COMPLAINTS', recordId: cid });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete complaint');
  }
}
