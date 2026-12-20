import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES } from '@/lib/permissions';
import { ok, forbidden, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { id } = await params;
    const entryId = Number(id);
    const existing = await prisma.diaryEntry.findUnique({ where: { id: entryId } });
    if (!existing) return notFound('Diary entry not found');
    if (user.role === ROLES.TEACHER && existing.teacherId !== user.teacher?.id) {
      return forbidden('You can only edit your own diary entries');
    }

    const body = await request.json();
    const updated = await prisma.diaryEntry.update({
      where: { id: entryId },
      data: {
        ...(body.date ? { date: new Date(`${body.date}T00:00:00.000Z`) } : {}),
        ...(body.classwork !== undefined ? { classwork: body.classwork || null } : {}),
        ...(body.homework !== undefined ? { homework: body.homework || null } : {}),
        ...(body.testSchedule !== undefined ? { testSchedule: body.testSchedule || null } : {}),
        ...(body.instructions !== undefined ? { instructions: body.instructions || null } : {}),
        ...(body.status ? { status: body.status, publishedAt: body.status === 'PUBLISHED' ? new Date() : existing.publishedAt } : {}),
      },
    });
    await logAudit({ userId: user.id, action: 'DIARY_UPDATED', module: 'DIARY', recordId: entryId });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update diary entry');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { id } = await params;
    const entryId = Number(id);
    const existing = await prisma.diaryEntry.findUnique({ where: { id: entryId } });
    if (!existing) return notFound('Diary entry not found');
    if (user.role === ROLES.TEACHER && existing.teacherId !== user.teacher?.id) {
      return forbidden('You can only delete your own diary entries');
    }

    await prisma.diaryEntry.delete({ where: { id: entryId } });
    await logAudit({ userId: user.id, action: 'DIARY_DELETED', module: 'DIARY', recordId: entryId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete diary entry');
  }
}
