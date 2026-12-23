import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { resolveCampusScope } from '@/lib/campus';
import { ok, serverError, parsePagination } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const scope = await resolveCampusScope(request, user);
    const { searchParams } = new URL(request.url);
    const { page, limit, skip } = parsePagination(searchParams, 30, 200);
    const billingMonth = searchParams.get('billingMonth');
    const status = searchParams.get('status');
    const classId = searchParams.get('classId');
    const search = searchParams.get('search') || '';

    const where = {
      ...scope.whereCampus,
      ...(billingMonth ? { billingMonth } : {}),
      ...(status ? { status } : {}),
      ...(classId ? { student: { classId: Number(classId) } } : {}),
      ...(search
        ? {
            OR: [
              { voucherNumber: { contains: search } },
              { student: { fullName: { contains: search } } },
              { student: { admissionNumber: { contains: search } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.feeVoucher.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          student: {
            select: {
              id: true,
              fullName: true,
              admissionNumber: true,
              fatherName: true,
              class: { select: { name: true } },
              section: { select: { name: true } },
              category: { select: { name: true } },
            },
          },
          academicYear: { select: { name: true } },
          items: true,
          payments: { include: { receipt: true } },
        },
      }),
      prisma.feeVoucher.count({ where }),
    ]);

    return ok(items, { page, limit, total });
  } catch (err) {
    return serverError(err, 'Failed to fetch fee vouchers');
  }
}
