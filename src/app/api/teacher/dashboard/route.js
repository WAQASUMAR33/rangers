import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES } from '@/lib/permissions';
import { ok, serverError } from '@/lib/helpers';
import dayjs from 'dayjs';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const teacherId = user.teacher?.id;
    const todayDate = new Date(`${dayjs().format('YYYY-MM-DD')}T00:00:00.000Z`);

    const assignments = teacherId
      ? await prisma.teacherAssignment.findMany({
          where: { teacherId },
          include: {
            class: { select: { id: true, name: true, code: true } },
            section: { select: { id: true, name: true, _count: { select: { students: true } } } },
            subject: { select: { id: true, name: true } },
          },
        })
      : [];

    const sectionIds = [...new Set(assignments.map((a) => a.sectionId))];
    const classIds = [...new Set(assignments.map((a) => a.classId))];

    const [totalStudents, todayAttendance, recentDiary, upcomingExams, recentComplaints] = await Promise.all([
      sectionIds.length > 0
        ? prisma.student.count({ where: { sectionId: { in: sectionIds }, deletedAt: null, admissionStatus: 'ACTIVE' } })
        : 0,
      sectionIds.length > 0
        ? prisma.attendance.findMany({
            where: { sectionId: { in: sectionIds }, date: todayDate },
            select: { sectionId: true, status: true },
          })
        : [],
      teacherId
        ? prisma.diaryEntry.findMany({
            where: { teacherId },
            include: { class: true, section: true, subject: true },
            orderBy: { date: 'desc' },
            take: 5,
          })
        : [],
      classIds.length > 0
        ? prisma.exam.findMany({
            where: { classId: { in: classIds } },
            include: { class: true, section: true },
            orderBy: { startDate: 'desc' },
            take: 5,
          })
        : [],
      teacherId
        ? prisma.studentComplaint.findMany({
            where: { teacherId },
            include: { student: { select: { fullName: true } }, category: true },
            orderBy: { date: 'desc' },
            take: 5,
          })
        : [],
    ]);

    const markedSections = new Set(todayAttendance.map((a) => a.sectionId));
    const pendingAttendanceSections = sectionIds.filter((sid) => !markedSections.has(sid)).length;

    return ok({
      teacher: user.teacher,
      assignments,
      kpis: {
        assignedClassesCount: classIds.length,
        assignedSubjectsCount: assignments.filter((a) => a.subjectId).length,
        totalStudents,
        todayPresent: todayAttendance.filter((a) => a.status === 'PRESENT').length,
        todayAbsent: todayAttendance.filter((a) => a.status === 'ABSENT').length,
        pendingAttendanceSections,
      },
      recentDiary,
      upcomingExams,
      recentComplaints,
    });
  } catch (err) {
    return serverError(err, 'Failed to load teacher dashboard');
  }
}
