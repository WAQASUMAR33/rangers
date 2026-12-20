import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, notFound, serverError, logAudit } from '@/lib/helpers';

export async function GET(request, { params }) {
  try {
    const { error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { id } = await params;
    const examId = Number(id);
    const exam = await prisma.exam.findUnique({
      where: { id: examId },
      include: {
        class: true,
        section: true,
        examSubjects: { include: { subject: true } },
        results: true,
      },
    });
    if (!exam) return notFound('Exam not found');

    const students = await prisma.student.findMany({
      where: {
        classId: exam.classId,
        ...(exam.sectionId ? { sectionId: exam.sectionId } : {}),
        deletedAt: null,
        admissionStatus: 'ACTIVE',
      },
      select: { id: true, admissionNumber: true, fullName: true, fatherName: true },
      orderBy: { fullName: 'asc' },
    });

    return ok({ exam, students });
  } catch (err) {
    return serverError(err, 'Failed to fetch exam results');
  }
}

export async function POST(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { id } = await params;
    const examId = Number(id);
    const body = await request.json();
    const { examSubjectId, entries } = body;

    if (!examSubjectId || !Array.isArray(entries) || entries.length === 0) {
      return badRequest('examSubjectId and entries array are required');
    }

    const examSubject = await prisma.examSubject.findFirst({
      where: { id: Number(examSubjectId), examId },
    });
    if (!examSubject) return notFound('Exam subject not found');

    const totalMarks = Number(examSubject.totalMarks);
    const passingMarks = Number(examSubject.passingMarks);
    const gradeRules = await prisma.gradeRule.findMany({ orderBy: { minPercentage: 'desc' } });

    const resolveGrade = (pct) => {
      const rule = gradeRules.find((g) => pct >= Number(g.minPercentage) && pct <= Number(g.maxPercentage));
      return rule ? rule.grade : pct >= 50 ? 'D' : 'F';
    };

    // Validate every mark entry strictly
    for (const entry of entries) {
      const obt = Number(entry.obtainedMarks);
      if (Number.isNaN(obt) || obt < 0 || obt > totalMarks) {
        return badRequest(`Obtained marks (${entry.obtainedMarks}) must be between 0 and ${totalMarks}.`);
      }
    }

    const saved = await prisma.$transaction(async (tx) => {
      const out = [];
      for (const entry of entries) {
        const obtained = entry.isAbsent ? 0 : Number(entry.obtainedMarks);
        const pct = totalMarks > 0 ? Number(((obtained / totalMarks) * 100).toFixed(2)) : 0;
        const grade = entry.isAbsent ? 'F' : resolveGrade(pct);
        const isPassed = !entry.isAbsent && obtained >= passingMarks;

        const rec = await tx.examResult.upsert({
          where: {
            examSubjectId_studentId: {
              examSubjectId: examSubject.id,
              studentId: Number(entry.studentId),
            },
          },
          update: {
            totalMarks,
            obtainedMarks: obtained,
            percentage: pct,
            grade,
            isPassed,
            isAbsent: Boolean(entry.isAbsent),
            remarks: entry.remarks || null,
          },
          create: {
            examId,
            examSubjectId: examSubject.id,
            studentId: Number(entry.studentId),
            totalMarks,
            obtainedMarks: obtained,
            percentage: pct,
            grade,
            isPassed,
            isAbsent: Boolean(entry.isAbsent),
            remarks: entry.remarks || null,
          },
        });
        out.push(rec);
      }
      return out;
    });

    await logAudit({
      userId: user.id,
      action: 'EXAM_MARKS_UPDATED',
      module: 'EXAMS',
      recordId: examId,
      details: { examSubjectId, entriesCount: saved.length },
    });

    return ok({ savedCount: saved.length });
  } catch (err) {
    return serverError(err, 'Failed to save exam marks');
  }
}
