import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES, isHeadOfficeUser } from '@/lib/permissions';
import { logAudit, parseZodError, getClientIp } from '@/lib/helpers';

const campusSchema = z.object({
  name: z.string().min(2).max(180),
  code: z.string().min(2).max(30),
  campusType: z.enum(['SCHOOL', 'COLLEGE', 'COMBINED', 'HEAD_OFFICE']).default('COMBINED'),
  principalName: z.string().max(150).optional().nullable(),
  email: z.string().email().max(150).optional().or(z.literal('')).nullable(),
  phone: z.string().max(40).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  capacity: z.coerce.number().int().min(10).max(50000).default(1000),
  isHeadOffice: z.boolean().optional().default(false),
  establishedDate: z.string().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

export async function GET(request) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  try {
    const headOfficeUser = isHeadOfficeUser(user);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const campusType = searchParams.get('campusType');
    const search = searchParams.get('search')?.trim();

    const where = { deletedAt: null };
    if (!headOfficeUser) {
      if (user.campusId) {
        where.id = user.campusId;
      } else if (user.teacher?.campusId) {
        where.id = user.teacher.campusId;
      }
    }
    if (status) where.status = status;
    if (campusType) where.campusType = campusType;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { code: { contains: search } },
        { city: { contains: search } },
        { principalName: { contains: search } },
      ];
    }

    const campuses = await prisma.campus.findMany({
      where,
      orderBy: [{ isHeadOffice: 'desc' }, { name: 'asc' }],
      include: {
        headOffice: { select: { id: true, name: true, code: true } },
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

    return NextResponse.json({
      success: true,
      data: campuses,
      meta: { isHeadOffice: headOfficeUser },
    });
  } catch (err) {
    console.error('Campuses GET error:', err);
    return NextResponse.json({ success: false, message: 'Failed to load campuses.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
  if (error) return error;

  if (!isHeadOfficeUser(user)) {
    return NextResponse.json(
      { success: false, message: 'Only Head Office administrators can create new campuses.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = campusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, message: parseZodError(parsed.error) }, { status: 400 });
    }

    const code = parsed.data.code.trim().toUpperCase();
    const dup = await prisma.campus.findUnique({ where: { code } });
    if (dup) {
      return NextResponse.json({ success: false, message: `Campus code "${code}" already exists.` }, { status: 409 });
    }

    let headOffice = await prisma.headOffice.findFirst({ orderBy: { id: 'asc' } });
    if (!headOffice) {
      headOffice = await prisma.headOffice.create({
        data: {
          name: 'Rangers Public School & College — Head Office',
          code: 'RPS-HO',
          status: 'ACTIVE',
        },
      });
    }

    const campus = await prisma.campus.create({
      data: {
        headOfficeId: headOffice.id,
        name: parsed.data.name.trim(),
        code,
        campusType: parsed.data.campusType,
        principalName: parsed.data.principalName || null,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
        city: parsed.data.city || null,
        capacity: parsed.data.capacity,
        isHeadOffice: Boolean(parsed.data.isHeadOffice),
        establishedDate: parsed.data.establishedDate ? new Date(parsed.data.establishedDate) : null,
        status: parsed.data.status,
      },
      include: {
        headOffice: { select: { id: true, name: true, code: true } },
        _count: { select: { students: true, teachers: true, classes: true, users: true } },
      },
    });

    await logAudit({
      userId: user.id,
      action: 'CAMPUS_CREATED',
      module: 'campuses',
      recordId: campus.id,
      details: { name: campus.name, code: campus.code, campusType: campus.campusType },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ success: true, data: campus, message: 'Campus created successfully.' }, { status: 201 });
  } catch (err) {
    console.error('Campuses POST error:', err);
    return NextResponse.json({ success: false, message: 'Failed to create campus.' }, { status: 500 });
  }
}
