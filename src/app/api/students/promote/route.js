import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, serverError, logAudit } from '@/lib/helpers';

/**
 * Promotes selected students to a destination academic year, class, and section.
 * NEVER overwrites historical enrollment, attendance, exam, or fee records.
 */
export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { studentIds, targetAcademicYearId, targetClassId, targetSectionId, remarks = null } = body;

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      return badRequest('Select at least one student to promote.');
    }
    if (!targetAcademicYearId || !targetClassId || !targetSectionId) {
      return badRequest('Destination academic year, class, and section are required.');
    }

    const promoted = await prisma.$transaction(async (tx) => {
      const results = [];
      for (const sid of studentIds) {
        const studentId = Number(sid);
        const st = await tx.student.findUnique({ where: { id: studentId } });
        if (!st) continue;

        // Mark current enrollment as PROMOTED (retaining historical record)
        await tx.studentEnrollment.updateMany({
          where: { studentId, academicYearId: st.academicYearId, status: 'ACTIVE' },
          data: { status: 'PROMOTED', promotedAt: new Date(), remarks },
        });

        // Create new enrollment for destination academic year
        await tx.studentEnrollment.upsert({
          where: {
            studentId_academicYearId: {
              studentId,
              academicYearId: Number(targetAcademicYearId),
            },
          },
          update: {
            classId: Number(targetClassId),
            sectionId: Number(targetSectionId),
            status: 'ACTIVE',
          },
          create: {
            studentId,
            academicYearId: Number(targetAcademicYearId),
            classId: Number(targetClassId),
            sectionId: Number(targetSectionId),
            status: 'ACTIVE',
            remarks,
          },
        });

        // Update student's current active placement
        const updated = await tx.student.update({
          where: { id: studentId },
          data: {
            academicYearId: Number(targetAcademicYearId),
            classId: Number(targetClassId),
            sectionId: Number(targetSectionId),
          },
        });
        results.push(updated.id);
      }
      return results;
    });

    await logAudit({
      userId: user.id,
      action: 'STUDENTS_PROMOTED',
      module: 'STUDENTS',
      details: { count: promoted.length, targetAcademicYearId, targetClassId, targetSectionId, studentIds: promoted },
    });

    return ok({ promotedCount: promoted.length, promotedIds: promoted });
  } catch (err) {
    return serverError(err, 'Failed to promote students');
  }
}
