import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES } from '@/lib/permissions';
import { ok, notFound, serverError, logAudit } from '@/lib/helpers';
import { notifyStudentParents } from '@/services/notificationService';

export async function POST(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { id } = await params;
    const examId = Number(id);
    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) return notFound('Exam not found');

    const updated = await prisma.exam.update({
      where: { id: examId },
      data: { status: 'PUBLISHED', publishedAt: new Date() },
    });

    // Notify parents of students who have results in this exam
    const results = await prisma.examResult.findMany({
      where: { examId },
      select: { studentId: true },
      distinct: ['studentId'],
    });

    for (const r of results) {
      notifyStudentParents(r.studentId, {
        type: 'EXAM_PUBLISHED',
        title: `Results Published: ${exam.name}`,
        message: `Examination results and report card for ${exam.name} are now available.`,
        targetType: 'EXAM',
        targetId: exam.id,
        pushSafeBody: 'New examination results are published in Rangers School Portal.',
      }).catch(() => {});
    }

    await logAudit({
      userId: user.id,
      action: 'EXAM_RESULTS_PUBLISHED',
      module: 'EXAMS',
      recordId: examId,
      details: { notifiedStudents: results.length },
    });

    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to publish exam results');
  }
}
