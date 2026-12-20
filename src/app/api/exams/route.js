import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, getActiveAcademicYear, logAudit } from '@/lib/helpers';
import { validateBody, examSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    let classFilter = undefined;
    if (user.role === ROLES.TEACHER && user.teacher) {
      const assigns = await prisma.teacherAssignment.findMany({
        where: { teacherId: user.teacher.id },
        select: { classId: true },
      });
      classFilter = { in: [...new Set(assigns.map((a) => a.classId))] };
    }

    const exams = await prisma.exam.findMany({
      where: { ...(classFilter ? { classId: classFilter } : {}) },
      include: {
        academicYear: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        examSubjects: { include: { subject: { select: { id: true, name: true } } } },
        _count: { select: { results: true } },
      },
      orderBy: { startDate: 'desc' },
    });

    return ok(exams);
  } catch (err) {
    return serverError(err, 'Failed to fetch exams');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const body = await request.json();
    const activeYear = await getActiveAcademicYear();
    const payload = { ...body, academicYearId: body.academicYearId || activeYear?.id };

    const { data, errors, message } = validateBody(examSchema, payload);
    if (errors) return badRequest(message, errors);

    // If subjects not explicitly provided, attach all active subjects of that class
    let subjectsToCreate = data.subjects;
    if (!subjectsToCreate || subjectsToCreate.length === 0) {
      const classSubjects = await prisma.subject.findMany({
        where: { classId: data.classId, status: 'ACTIVE' },
      });
      subjectsToCreate = classSubjects.map((s) => ({
        subjectId: s.id,
        examDate: data.startDate,
        totalMarks: 100,
        passingMarks: 50,
      }));
    }

    const exam = await prisma.exam.create({
      data: {
        name: data.name,
        examType: data.examType,
        academicYearId: data.academicYearId,
        classId: data.classId,
        sectionId: data.sectionId || null,
        startDate: new Date(`${data.startDate}T00:00:00.000Z`),
        endDate: data.endDate ? new Date(`${data.endDate}T00:00:00.000Z`) : null,
        status: 'DRAFT',
        createdById: user.teacher?.id || null,
        examSubjects: {
          create: subjectsToCreate.map((s) => ({
            subjectId: s.subjectId,
            examDate: new Date(`${s.examDate}T00:00:00.000Z`),
            totalMarks: s.totalMarks,
            passingMarks: s.passingMarks,
          })),
        },
      },
      include: {
        class: true,
        section: true,
        examSubjects: { include: { subject: true } },
      },
    });

    await logAudit({ userId: user.id, action: 'EXAM_CREATED', module: 'EXAMS', recordId: exam.id, details: { name: exam.name } });
    return created(exam, 'Examination created in DRAFT status');
  } catch (err) {
    return serverError(err, 'Failed to create examination');
  }
}
