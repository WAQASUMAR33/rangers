import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES, verifyTeacherClassAccess } from '@/lib/permissions';
import { ok, badRequest, forbidden, serverError, getActiveAcademicYear, logAudit } from '@/lib/helpers';
import { validateBody, attendanceSubmitSchema } from '@/lib/validation';
import { notifyStudentParents } from '@/services/notificationService';
import dayjs from 'dayjs';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const classId = Number(searchParams.get('classId'));
    const sectionId = Number(searchParams.get('sectionId'));
    const dateStr = searchParams.get('date') || dayjs().format('YYYY-MM-DD');

    if (!classId || !sectionId) {
      return badRequest('classId and sectionId are required');
    }

    const hasAccess = await verifyTeacherClassAccess(user, classId, sectionId);
    if (!hasAccess) return forbidden('You are not assigned to this class/section.');

    const targetDate = new Date(`${dateStr}T00:00:00.000Z`);

    const [students, existingRecords] = await Promise.all([
      prisma.student.findMany({
        where: { classId, sectionId, deletedAt: null, admissionStatus: 'ACTIVE' },
        orderBy: { fullName: 'asc' },
        select: { id: true, admissionNumber: true, fullName: true, fatherName: true },
      }),
      prisma.attendance.findMany({
        where: { classId, sectionId, date: targetDate },
      }),
    ]);

    const recordMap = new Map(existingRecords.map((r) => [r.studentId, r]));

    const rows = students.map((st) => {
      const rec = recordMap.get(st.id);
      return {
        studentId: st.id,
        admissionNumber: st.admissionNumber,
        fullName: st.fullName,
        fatherName: st.fatherName,
        attendanceId: rec?.id || null,
        status: rec?.status || 'PRESENT',
        remarks: rec?.remarks || '',
        alreadyMarked: Boolean(rec),
      };
    });

    return ok({ date: dateStr, classId, sectionId, rows, alreadyMarked: existingRecords.length > 0 });
  } catch (err) {
    return serverError(err, 'Failed to load attendance');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(attendanceSubmitSchema, body);
    if (errors) return badRequest(message, errors);

    const hasAccess = await verifyTeacherClassAccess(user, data.classId, data.sectionId);
    if (!hasAccess) return forbidden('You are not authorized to mark attendance for this class/section.');

    const activeYear = await getActiveAcademicYear();
    const targetDate = new Date(`${data.date}T00:00:00.000Z`);

    const saved = await prisma.$transaction(async (tx) => {
      const results = [];
      for (const rec of data.records) {
        const upserted = await tx.attendance.upsert({
          where: {
            studentId_date: {
              studentId: rec.studentId,
              date: targetDate,
            },
          },
          update: {
            status: rec.status,
            remarks: rec.remarks || null,
            markedById: user.teacher?.id || null,
          },
          create: {
            studentId: rec.studentId,
            academicYearId: activeYear.id,
            classId: data.classId,
            sectionId: data.sectionId,
            date: targetDate,
            status: rec.status,
            remarks: rec.remarks || null,
            markedById: user.teacher?.id || null,
          },
        });
        results.push(upserted);
      }
      return results;
    });

    // Notify parents of absent students asynchronously
    for (const rec of saved.filter((r) => r.status === 'ABSENT')) {
      notifyStudentParents(rec.studentId, {
        type: 'STUDENT_ABSENT',
        title: 'Attendance Alert',
        message: `Your child was marked ABSENT on ${dayjs(targetDate).format('DD MMM YYYY')}.`,
        targetType: 'ATTENDANCE',
        targetId: rec.id,
        pushSafeBody: 'Attendance update available in Rangers School Portal.',
      }).catch(() => {});
    }

    await logAudit({
      userId: user.id,
      action: 'ATTENDANCE_SUBMITTED',
      module: 'ATTENDANCE',
      details: { classId: data.classId, sectionId: data.sectionId, date: data.date, count: saved.length },
    });

    return ok({ count: saved.length, date: data.date });
  } catch (err) {
    return serverError(err, 'Failed to submit attendance');
  }
}
