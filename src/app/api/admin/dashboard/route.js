import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, serverError, getActiveAcademicYear } from '@/lib/helpers';
import dayjs from 'dayjs';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const activeYear = await getActiveAcademicYear();
    const academicYearId = searchParams.get('academicYearId')
      ? Number(searchParams.get('academicYearId'))
      : activeYear?.id;

    const todayStr = searchParams.get('date') || dayjs().format('YYYY-MM-DD');
    const todayDate = new Date(`${todayStr}T00:00:00.000Z`);
    const currentMonth = dayjs(todayDate).format('YYYY-MM');

    const [
      totalStudents,
      activeStudents,
      totalTeachers,
      totalClasses,
      todayAttendance,
      monthlyVouchers,
      allUnpaidVouchers,
      monthlyPayments,
      recentRegistrations,
      recentPayments,
      recentActivities,
      upcomingCirculars,
      last6MonthsVouchers,
    ] = await Promise.all([
      prisma.student.count({ where: { deletedAt: null, ...(academicYearId ? { academicYearId } : {}) } }),
      prisma.student.count({ where: { deletedAt: null, admissionStatus: 'ACTIVE', ...(academicYearId ? { academicYearId } : {}) } }),
      prisma.teacher.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      prisma.class.count({ where: { status: 'ACTIVE', ...(academicYearId ? { academicYearId } : {}) } }),
      prisma.attendance.groupBy({
        by: ['status'],
        where: { date: todayDate, ...(academicYearId ? { academicYearId } : {}) },
        _count: { id: true },
      }),
      prisma.feeVoucher.aggregate({
        where: { billingMonth: currentMonth, status: { not: 'CANCELLED' } },
        _sum: { netPayable: true, paidAmount: true, balanceAmount: true },
        _count: { id: true },
      }),
      prisma.feeVoucher.findMany({
        where: { status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] } },
        select: { id: true, studentId: true, balanceAmount: true, status: true, dueDate: true },
      }),
      prisma.feePayment.groupBy({
        by: ['paymentMethod'],
        where: {
          paymentDate: {
            gte: dayjs(todayDate).startOf('month').toDate(),
            lte: dayjs(todayDate).endOf('month').toDate(),
          },
        },
        _sum: { amount: true },
      }),
      prisma.student.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: { class: true, section: true, category: true },
      }),
      prisma.feePayment.findMany({
        orderBy: { paymentDate: 'desc' },
        take: 6,
        include: {
          student: { select: { fullName: true, admissionNumber: true } },
          voucher: { select: { voucherNumber: true, billingMonth: true } },
          receipt: { select: { receiptNumber: true } },
        },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { user: { select: { fullName: true, email: true } } },
      }),
      prisma.schoolCircular.findMany({
        where: { isPublished: true },
        orderBy: { publishedAt: 'desc' },
        take: 5,
      }),
      prisma.feeVoucher.groupBy({
        by: ['billingMonth'],
        where: { status: { not: 'CANCELLED' } },
        _sum: { netPayable: true, paidAmount: true },
        orderBy: { billingMonth: 'asc' },
        take: 6,
      }),
    ]);

    const attMap = { PRESENT: 0, ABSENT: 0, LEAVE: 0, LATE: 0 };
    for (const row of todayAttendance) {
      attMap[row.status] = row._count.id;
    }

    let onlineCollection = 0;
    let cashBankCollection = 0;
    for (const mp of monthlyPayments) {
      const amt = Number(mp._sum.amount || 0);
      if (['ONLINE', 'JAZZCASH', 'EASYPAISA', 'CARD'].includes(mp.paymentMethod)) {
        onlineCollection += amt;
      } else {
        cashBankCollection += amt;
      }
    }

    const outstandingFees = allUnpaidVouchers.reduce((sum, v) => sum + Number(v.balanceAmount || 0), 0);
    const defaulterSet = new Set(
      allUnpaidVouchers
        .filter((v) => new Date(v.dueDate) < new Date() && Number(v.balanceAmount) > 0)
        .map((v) => v.studentId)
    );

    const voucherStatusCounts = await prisma.feeVoucher.groupBy({
      by: ['status'],
      _count: { id: true },
    });

    return ok({
      activeAcademicYear: activeYear,
      kpis: {
        totalStudents,
        activeStudents,
        totalTeachers,
        totalClasses,
        presentToday: attMap.PRESENT,
        absentToday: attMap.ABSENT,
        leaveToday: attMap.LEAVE,
        lateToday: attMap.LATE,
        monthlyBilling: Number(monthlyVouchers._sum.netPayable || 0),
        monthlyCollection: Number(monthlyVouchers._sum.paidAmount || 0),
        onlineCollection,
        cashBankCollection,
        outstandingFees,
        feeDefaultersCount: defaulterSet.size,
      },
      charts: {
        attendanceToday: [
          { label: 'Present', value: attMap.PRESENT },
          { label: 'Absent', value: attMap.ABSENT },
          { label: 'Leave', value: attMap.LEAVE },
          { label: 'Late', value: attMap.LATE },
        ],
        monthlyFeeTrend: last6MonthsVouchers.map((m) => ({
          month: m.billingMonth,
          billed: Number(m._sum.netPayable || 0),
          collected: Number(m._sum.paidAmount || 0),
        })),
        voucherStatusOverview: voucherStatusCounts.map((s) => ({
          status: s.status,
          count: s._count.id,
        })),
      },
      recentRegistrations,
      recentPayments,
      recentActivities,
      upcomingCirculars,
    });
  } catch (err) {
    return serverError(err, 'Failed to load admin dashboard');
  }
}
