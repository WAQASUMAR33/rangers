import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES, verifyParentChildAccess, getParentChildIds } from '@/lib/permissions';
import { ok, forbidden, badRequest, serverError } from '@/lib/helpers';
import dayjs from 'dayjs';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.PARENT, ...ADMIN_ROLES] });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    let studentId = searchParams.get('studentId') ? Number(searchParams.get('studentId')) : null;

    if (user.role === ROLES.PARENT) {
      const childIds = await getParentChildIds(user);
      if (childIds.length === 0) {
        return ok({ children: [], selectedChild: null });
      }
      if (!studentId) {
        studentId = childIds[0];
      } else {
        const allowed = await verifyParentChildAccess(user, studentId);
        if (!allowed) return forbidden('You can only view your own linked children.');
      }
    } else if (!studentId) {
      const first = await prisma.student.findFirst({ where: { deletedAt: null } });
      studentId = first?.id;
    }

    if (!studentId) return badRequest('No student linked to this account.');

    const child = await prisma.student.findUnique({
      where: { id: studentId },
      include: { class: true, section: true, category: true, academicYear: true },
    });

    const monthStart = dayjs().startOf('month').toDate();
    const monthEnd = dayjs().endOf('month').toDate();

    const [vouchers, payments, attendance, diary, complaints, examResults, circulars, notifications] = await Promise.all([
      prisma.feeVoucher.findMany({
        where: { studentId },
        include: { items: true, payments: { include: { receipt: true } } },
        orderBy: { billingMonth: 'desc' },
      }),
      prisma.feePayment.findMany({
        where: { studentId },
        include: { voucher: { select: { voucherNumber: true, billingMonth: true } }, receipt: true },
        orderBy: { paymentDate: 'desc' },
        take: 10,
      }),
      prisma.attendance.findMany({
        where: { studentId, date: { gte: monthStart, lte: monthEnd } },
        orderBy: { date: 'desc' },
      }),
      prisma.diaryEntry.findMany({
        where: { classId: child.classId, sectionId: child.sectionId, status: 'PUBLISHED' },
        include: { subject: { select: { name: true } }, teacher: { select: { fullName: true } } },
        orderBy: { date: 'desc' },
        take: 15,
      }),
      prisma.studentComplaint.findMany({
        where: { studentId, isPublished: true },
        include: { category: true, teacher: { select: { fullName: true } } },
        orderBy: { date: 'desc' },
        take: 15,
      }),
      prisma.examResult.findMany({
        where: { studentId, exam: { status: 'PUBLISHED' } },
        include: {
          exam: { select: { id: true, name: true, examType: true, startDate: true } },
          examSubject: { include: { subject: { select: { name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.schoolCircular.findMany({
        where: {
          isPublished: true,
          OR: [{ targetScope: 'ALL' }, { targets: { some: { classId: child.classId } } }],
        },
        orderBy: { publishedAt: 'desc' },
        take: 10,
      }),
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    const present = attendance.filter((a) => a.status === 'PRESENT').length;
    const absent = attendance.filter((a) => a.status === 'ABSENT').length;
    const leave = attendance.filter((a) => a.status === 'LEAVE').length;
    const late = attendance.filter((a) => a.status === 'LATE').length;
    const totalAtt = attendance.length;
    const attendancePct = totalAtt > 0 ? Number((((present + late) / totalAtt) * 100).toFixed(1)) : 100;

    const pendingVouchers = vouchers.filter((v) => v.status !== 'PAID' && v.status !== 'CANCELLED');
    const outstandingBalance = pendingVouchers.reduce((sum, v) => sum + Number(v.balanceAmount || 0), 0);

    return ok({
      selectedChild: child,
      summary: {
        pendingVouchersCount: pendingVouchers.length,
        outstandingBalance,
        attendance: { present, absent, leave, late, total: totalAtt, percentage: attendancePct },
        complaintsCount: complaints.length,
      },
      vouchers,
      payments,
      attendance,
      diary,
      complaints,
      examResults,
      circulars,
      notifications,
    });
  } catch (err) {
    return serverError(err, 'Failed to load parent dashboard');
  }
}
