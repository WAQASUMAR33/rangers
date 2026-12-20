import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const yearId = Number(id);
    const existing = await prisma.academicYear.findUnique({ where: { id: yearId } });
    if (!existing) return notFound('Academic year not found');

    const body = await request.json();

    const updated = await prisma.$transaction(async (tx) => {
      if (body.isActive === true) {
        await tx.academicYear.updateMany({
          where: { id: { not: yearId }, isActive: true },
          data: { isActive: false },
        });
      }
      return tx.academicYear.update({
        where: { id: yearId },
        data: {
          ...(body.name ? { name: body.name } : {}),
          ...(body.startDate ? { startDate: new Date(body.startDate) } : {}),
          ...(body.endDate ? { endDate: new Date(body.endDate) } : {}),
          ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
          ...(body.status ? { status: body.status } : {}),
        },
      });
    });

    await logAudit({
      userId: user.id,
      action: 'ACADEMIC_YEAR_UPDATED',
      module: 'ACADEMICS',
      recordId: yearId,
      details: body,
    });

    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update academic year');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const yearId = Number(id);
    const count = await prisma.student.count({ where: { academicYearId: yearId } });
    if (count > 0) {
      return badRequest('Cannot delete academic year with enrolled students. Archive it instead.');
    }

    await prisma.academicYear.delete({ where: { id: yearId } });
    await logAudit({ userId: user.id, action: 'ACADEMIC_YEAR_DELETED', module: 'ACADEMICS', recordId: yearId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete academic year');
  }
}
