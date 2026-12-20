import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, complaintSchema } from '@/lib/validation';
import { notifyStudentParents } from '@/services/notificationService';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const [complaints, categories] = await Promise.all([
      prisma.studentComplaint.findMany({
        where: user.role === ROLES.TEACHER && user.teacher ? { teacherId: user.teacher.id } : {},
        include: {
          student: { select: { id: true, fullName: true, admissionNumber: true } },
          class: { select: { id: true, name: true } },
          subject: { select: { id: true, name: true } },
          category: true,
          teacher: { select: { id: true, fullName: true } },
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: 100,
      }),
      prisma.complaintCategory.findMany({ where: { status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
    ]);

    return ok({ complaints, categories });
  } catch (err) {
    return serverError(err, 'Failed to load complaints');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(complaintSchema, body);
    if (errors) return badRequest(message, errors);

    let teacherId = user.teacher?.id;
    if (!teacherId) {
      const firstTeacher = await prisma.teacher.findFirst();
      teacherId = firstTeacher?.id;
    }

    const complaint = await prisma.studentComplaint.create({
      data: {
        studentId: data.studentId,
        classId: data.classId,
        subjectId: data.subjectId || null,
        categoryId: data.categoryId,
        teacherId,
        description: data.description,
        date: new Date(`${data.date}T00:00:00.000Z`),
        isPublished: data.isPublished,
        status: data.status || 'OPEN',
      },
      include: { student: true, category: true, teacher: true },
    });

    if (complaint.isPublished) {
      notifyStudentParents(complaint.studentId, {
        type: 'NEW_COMPLAINT',
        title: `Teacher Remark: ${complaint.category.name}`,
        message: `A new remark was recorded by ${complaint.teacher.fullName}.`,
        targetType: 'COMPLAINT',
        targetId: complaint.id,
        pushSafeBody: 'New teacher remark available in Rangers School Portal.',
      }).catch(() => {});
    }

    await logAudit({ userId: user.id, action: 'COMPLAINT_CREATED', module: 'COMPLAINTS', recordId: complaint.id });
    return created(complaint, 'Student complaint recorded');
  } catch (err) {
    return serverError(err, 'Failed to record complaint');
  }
}
