import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES, verifyTeacherClassAccess } from '@/lib/permissions';
import { ok, created, badRequest, forbidden, serverError, getActiveAcademicYear, logAudit } from '@/lib/helpers';
import { validateBody, diarySchema } from '@/lib/validation';
import { notifyStudentParents } from '@/services/notificationService';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const classId = searchParams.get('classId');
    const sectionId = searchParams.get('sectionId');
    const subjectId = searchParams.get('subjectId');
    const date = searchParams.get('date');

    const where = {
      ...(user.role === ROLES.TEACHER && user.teacher ? { teacherId: user.teacher.id } : {}),
      ...(classId ? { classId: Number(classId) } : {}),
      ...(sectionId ? { sectionId: Number(sectionId) } : {}),
      ...(subjectId ? { subjectId: Number(subjectId) } : {}),
      ...(date ? { date: new Date(`${date}T00:00:00.000Z`) } : {}),
    };

    const entries = await prisma.diaryEntry.findMany({
      where,
      include: {
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true } },
        teacher: { select: { id: true, fullName: true } },
        attachments: true,
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    });

    return ok(entries);
  } catch (err) {
    return serverError(err, 'Failed to load diary entries');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(diarySchema, body);
    if (errors) return badRequest(message, errors);

    const hasAccess = await verifyTeacherClassAccess(user, data.classId, data.sectionId);
    if (!hasAccess) return forbidden('You are not assigned to this class/section.');

    const activeYear = await getActiveAcademicYear();
    let teacherId = user.teacher?.id;
    if (!teacherId) {
      const firstTeacher = await prisma.teacher.findFirst();
      teacherId = firstTeacher?.id;
    }
    if (!teacherId) return badRequest('No teacher profile linked to create diary entry.');

    const entry = await prisma.diaryEntry.create({
      data: {
        academicYearId: activeYear.id,
        classId: data.classId,
        sectionId: data.sectionId,
        subjectId: data.subjectId,
        teacherId,
        date: new Date(`${data.date}T00:00:00.000Z`),
        classwork: data.classwork || null,
        homework: data.homework || null,
        testSchedule: data.testSchedule || null,
        instructions: data.instructions || null,
        status: data.status,
        publishedAt: data.status === 'PUBLISHED' ? new Date() : null,
      },
      include: { class: true, section: true, subject: true, teacher: true },
    });

    if (entry.status === 'PUBLISHED') {
      const students = await prisma.student.findMany({
        where: { classId: entry.classId, sectionId: entry.sectionId, deletedAt: null, admissionStatus: 'ACTIVE' },
        select: { id: true },
      });
      for (const st of students) {
        notifyStudentParents(st.id, {
          type: 'NEW_HOMEWORK',
          title: `Daily Diary: ${entry.subject.name}`,
          message: `New classwork/homework published for ${entry.class.name}-${entry.section.name}.`,
          targetType: 'DIARY',
          targetId: entry.id,
          pushSafeBody: 'New daily class diary published in Rangers School Portal.',
        }).catch(() => {});
      }
    }

    await logAudit({ userId: user.id, action: 'DIARY_CREATED', module: 'DIARY', recordId: entry.id });
    return created(entry, 'Diary entry saved');
  } catch (err) {
    return serverError(err, 'Failed to create diary entry');
  }
}
