import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, serverError, addMoney } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const billingMonth = searchParams.get('billingMonth');
    const classId = searchParams.get('classId');

    const vouchers = await prisma.feeVoucher.findMany({
      where: {
        status: { not: 'CANCELLED' },
        ...(billingMonth ? { billingMonth } : {}),
        ...(classId ? { student: { classId: Number(classId) } } : {}),
      },
      include: {
        student: {
          select: {
            id: true,
            fullName: true,
            admissionNumber: true,
            class: { select: { name: true } },
            section: { select: { name: true } },
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    const totalBilled = vouchers.reduce((acc, v) => addMoney(acc, v.netPayable), 0);
    const totalCollected = vouchers.reduce((acc, v) => addMoney(acc, v.paidAmount), 0);
    const totalOutstanding = vouchers.reduce((acc, v) => addMoney(acc, v.balanceAmount), 0);

    const defaulters = vouchers.filter(
      (v) => Number(v.balanceAmount) > 0 && new Date(v.dueDate) < new Date()
    );

    return ok({
      summary: {
        totalVouchers: vouchers.length,
        totalBilled,
        totalCollected,
        totalOutstanding,
        defaultersCount: defaulters.length,
      },
      vouchers,
      defaulters,
    });
  } catch (err) {
    return serverError(err, 'Failed to load financial ledger');
  }
}
