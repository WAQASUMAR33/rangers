import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES, verifyTeacherClassAccess } from '@/lib/permissions';
import { ok, badRequest, forbidden, serverError } from '@/lib/helpers';
import dayjs from 'dayjs';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.TEACHER, ...ADMIN_ROLES] });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const classId = Number(searchParams.get('classId'));
    const sectionId = Number(searchParams.get('sectionId'));
    const month = searchParams.get('month') || dayjs().format('YYYY-MM');

    if (!classId || !sectionId) return badRequest('classId and sectionId are required');
    const allowed = await verifyTeacherClassAccess(user, classId, sectionId);
    if (!allowed) return forbidden('Not authorized for this class/section');

    const startDate = dayjs(`${month}-01`).startOf('month').toDate();
    const endDate = dayjs(`${month}-01`).endOf('month').toDate();

    const [students, records] = await Promise.all([
      prisma.student.findMany({
        where: { classId, sectionId, deletedAt: null, admissionStatus: 'ACTIVE' },
        select: { id: true, fullName: true, admissionNumber: true },
        orderBy: { fullName: 'asc' },
      }),
      prisma.attendance.findMany({
        where: { classId, sectionId, date: { gte: startDate, lte: endDate } },
      }),
    ]);

    const summary = students.map((st) => {
      const stRecs = records.filter((r) => r.studentId === st.id);
      const present = stRecs.filter((r) => r.status === 'PRESENT').length;
      const absent = stRecs.filter((r) => r.status === 'ABSENT').length;
      const leave = stRecs.filter((r) => r.status === 'LEAVE').length;
      const late = stRecs.filter((r) => r.status === 'LATE').length;
      const total = stRecs.length;
      const percentage = total > 0 ? Number((((present + late) / total) * 100).toFixed(1)) : 0;
      return { ...st, present, absent, leave, late, total, percentage };
    });

    return ok({ month, summary });
  } catch (err) {
    return serverError(err, 'Failed to compute attendance summary');
  }
}
