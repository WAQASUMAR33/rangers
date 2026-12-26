import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, notFound, serverError, logAudit } from '@/lib/helpers';

export async function GET(request, { params }) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const teacher = await prisma.teacher.findUnique({
      where: { id: Number(id) },
      include: {
        user: { select: { id: true, email: true, isActive: true, lastLoginAt: true } },
        staffCategory: { select: { id: true, name: true, code: true } },
        assignments: { include: { class: true, section: true, subject: true, academicYear: true } },
        classTeacherOf: { include: { class: true } },
      },
    });
    if (!teacher || teacher.deletedAt) return notFound('Teacher not found');
    return ok(teacher);
  } catch (err) {
    return serverError(err, 'Failed to fetch teacher');
  }
}

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const teacherId = Number(id);
    const existing = await prisma.teacher.findUnique({ where: { id: teacherId } });
    if (!existing) return notFound('Teacher not found');

    const body = await request.json();

    const updated = await prisma.$transaction(async (tx) => {
      if (body.status) {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            isActive: body.status === 'ACTIVE',
            ...(body.fullName ? { fullName: body.fullName } : {}),
            ...(body.mobile ? { phone: body.mobile } : {}),
          },
        });
      }
      return tx.teacher.update({
        where: { id: teacherId },
        data: {
          ...(body.fullName ? { fullName: body.fullName } : {}),
          ...(body.mobile ? { mobile: body.mobile } : {}),
          ...(body.staffCategoryId !== undefined
            ? { staffCategoryId: body.staffCategoryId ? Number(body.staffCategoryId) : null }
            : {}),
          ...(body.cnic !== undefined ? { cnic: body.cnic } : {}),
          ...(body.address !== undefined ? { address: body.address } : {}),
          ...(body.qualification !== undefined ? { qualification: body.qualification } : {}),
          ...(body.status ? { status: body.status } : {}),
        },
        include: {
          staffCategory: { select: { id: true, name: true, code: true } },
        },
      });
    });

    await logAudit({ userId: user.id, action: 'TEACHER_UPDATED', module: 'TEACHERS', recordId: teacherId, details: body });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update teacher');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const teacherId = Number(id);
    const existing = await prisma.teacher.findUnique({ where: { id: teacherId } });
    if (!existing) return notFound('Teacher not found');

    await prisma.$transaction([
      prisma.teacher.update({ where: { id: teacherId }, data: { deletedAt: new Date(), status: 'INACTIVE' } }),
      prisma.user.update({ where: { id: existing.userId }, data: { isActive: false, deletedAt: new Date() } }),
    ]);

    await logAudit({ userId: user.id, action: 'TEACHER_ARCHIVED', module: 'TEACHERS', recordId: teacherId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to archive teacher');
  }
}
