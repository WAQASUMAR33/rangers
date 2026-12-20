import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, getActiveAcademicYear, logAudit } from '@/lib/helpers';

export async function POST(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const teacherId = Number(id);
    const body = await request.json();

    if (!body.classId || !body.sectionId) {
      return badRequest('classId and sectionId are required');
    }

    const activeYear = await getActiveAcademicYear();
    const academicYearId = body.academicYearId ? Number(body.academicYearId) : activeYear?.id;

    const assignment = await prisma.teacherAssignment.create({
      data: {
        teacherId,
        classId: Number(body.classId),
        sectionId: Number(body.sectionId),
        subjectId: body.subjectId ? Number(body.subjectId) : null,
        academicYearId,
        isClassTeacher: Boolean(body.isClassTeacher),
      },
      include: { class: true, section: true, subject: true },
    });

    if (body.isClassTeacher) {
      await prisma.section.update({
        where: { id: Number(body.sectionId) },
        data: { classTeacherId: teacherId },
      });
    }

    await logAudit({
      userId: user.id,
      action: 'TEACHER_ASSIGNED',
      module: 'TEACHERS',
      recordId: teacherId,
      details: { classId: body.classId, sectionId: body.sectionId, subjectId: body.subjectId },
    });

    return created(assignment, 'Teacher assignment added');
  } catch (err) {
    return serverError(err, 'Failed to assign teacher');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const assignmentId = Number(searchParams.get('assignmentId'));
    if (!assignmentId) return badRequest('assignmentId query param required');

    await prisma.teacherAssignment.delete({ where: { id: assignmentId } });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to remove assignment');
  }
}
