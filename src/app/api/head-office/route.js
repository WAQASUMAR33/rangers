import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES, isHeadOfficeUser } from '@/lib/permissions';
import { logAudit, parseZodError, getClientIp, toNumber } from '@/lib/helpers';

const headOfficeUpdateSchema = z.object({
  name: z.string().min(2).max(180),
  code: z.string().min(2).max(30),
  registrationNo: z.string().max(80).optional().nullable(),
  directorName: z.string().max(150).optional().nullable(),
  email: z.string().email().max(150).optional().or(z.literal('')).nullable(),
  phone: z.string().max(40).optional().nullable(),
  website: z.string().max(200).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  province: z.string().max(100).optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export async function GET(request) {
  const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
  if (error) return error;

  if (!isHeadOfficeUser(user)) {
    return NextResponse.json(
      { success: false, message: 'Only Head Office administrators can access the Head Office overview.' },
      { status: 403 }
    );
  }

  try {
    const headOffice = await prisma.headOffice.findFirst({
      orderBy: { id: 'asc' },
    });

    const campuses = await prisma.campus.findMany({
      where: { deletedAt: null },
      orderBy: [{ isHeadOffice: 'desc' }, { name: 'asc' }],
      include: {
        _count: {
          select: {
            students: true,
            teachers: true,
            classes: true,
            users: true,
          },
        },
      },
    });

    const currentMonth = new Date().toISOString().slice(0, 7);

    const campusStats = await Promise.all(
      campuses.map(async (c) => {
        const [activeStudents, monthlyVouchers, outstandingAgg] = await Promise.all([
          prisma.student.count({
            where: { campusId: c.id, deletedAt: null, admissionStatus: 'ACTIVE' },
          }),
          prisma.feeVoucher.aggregate({
            where: { campusId: c.id, billingMonth: currentMonth, status: { not: 'CANCELLED' } },
            _sum: { netPayable: true, paidAmount: true },
          }),
          prisma.feeVoucher.aggregate({
            where: { campusId: c.id, status: { in: ['UNPAID', 'PARTIAL', 'OVERDUE'] } },
            _sum: { balanceAmount: true },
          }),
        ]);

        return {
          id: c.id,
          name: c.name,
          code: c.code,
          campusType: c.campusType,
          principalName: c.principalName,
          city: c.city,
          phone: c.phone,
          email: c.email,
          capacity: c.capacity,
          isHeadOffice: c.isHeadOffice,
          status: c.status,
          totalStudents: c._count.students,
          activeStudents,
          totalTeachers: c._count.teachers,
          totalClasses: c._count.classes,
          totalUsers: c._count.users,
          monthlyBilling: toNumber(monthlyVouchers._sum.netPayable),
          monthlyCollection: toNumber(monthlyVouchers._sum.paidAmount),
          outstandingFees: toNumber(outstandingAgg._sum.balanceAmount),
        };
      })
    );

    const totals = campusStats.reduce(
      (acc, c) => {
        acc.totalCampuses += 1;
        if (c.status === 'ACTIVE') acc.activeCampuses += 1;
        acc.totalStudents += c.totalStudents;
        acc.activeStudents += c.activeStudents;
        acc.totalTeachers += c.totalTeachers;
        acc.totalClasses += c.totalClasses;
        acc.monthlyBilling += c.monthlyBilling;
        acc.monthlyCollection += c.monthlyCollection;
        acc.outstandingFees += c.outstandingFees;
        return acc;
      },
      {
        totalCampuses: 0,
        activeCampuses: 0,
        totalStudents: 0,
        activeStudents: 0,
        totalTeachers: 0,
        totalClasses: 0,
        monthlyBilling: 0,
        monthlyCollection: 0,
        outstandingFees: 0,
      }
    );

    return NextResponse.json({
      success: true,
      data: {
        headOffice,
        totals,
        campuses: campusStats,
      },
    });
  } catch (err) {
    console.error('Head Office GET error:', err);
    return NextResponse.json({ success: false, message: 'Failed to load Head Office overview.' }, { status: 500 });
  }
}

export async function PUT(request) {
  const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
  if (error) return error;

  if (!isHeadOfficeUser(user)) {
    return NextResponse.json(
      { success: false, message: 'Only Head Office administrators can update Head Office settings.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = headOfficeUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, message: parseZodError(parsed.error) }, { status: 400 });
    }

    const existing = await prisma.headOffice.findFirst({ orderBy: { id: 'asc' } });
    const data = {
      name: parsed.data.name.trim(),
      code: parsed.data.code.trim().toUpperCase(),
      registrationNo: parsed.data.registrationNo || null,
      directorName: parsed.data.directorName || null,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      website: parsed.data.website || null,
      address: parsed.data.address || null,
      city: parsed.data.city || null,
      province: parsed.data.province || null,
      status: parsed.data.status || 'ACTIVE',
    };

    const updated = existing
      ? await prisma.headOffice.update({ where: { id: existing.id }, data })
      : await prisma.headOffice.create({ data });

    await logAudit({
      userId: user.id,
      action: 'HEAD_OFFICE_UPDATED',
      module: 'headoffice',
      recordId: updated.id,
      details: { name: updated.name, code: updated.code },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ success: true, data: updated, message: 'Head Office profile updated successfully.' });
  } catch (err) {
    console.error('Head Office PUT error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update Head Office profile.' }, { status: 500 });
  }
}
