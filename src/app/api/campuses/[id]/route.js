import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES, isHeadOfficeUser } from '@/lib/permissions';
import { logAudit, parseZodError, getClientIp } from '@/lib/helpers';

const campusUpdateSchema = z.object({
  name: z.string().min(2).max(180).optional(),
  code: z.string().min(2).max(30).optional(),
  campusType: z.enum(['SCHOOL', 'COLLEGE', 'COMBINED', 'HEAD_OFFICE']).optional(),
  principalName: z.string().max(150).optional().nullable(),
  email: z.string().email().max(150).optional().or(z.literal('')).nullable(),
  phone: z.string().max(40).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  capacity: z.coerce.number().int().min(10).max(50000).optional(),
  isHeadOffice: z.boolean().optional(),
  establishedDate: z.string().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export async function GET(request, { params }) {
  const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
  if (error) return error;

  const { id } = await params;
  const campusId = parseInt(id, 10);
  if (!campusId) {
    return NextResponse.json({ success: false, message: 'Invalid campus ID.' }, { status: 400 });
  }

  if (!isHeadOfficeUser(user) && user.campusId !== campusId) {
    return NextResponse.json({ success: false, message: 'Access denied to this campus.' }, { status: 403 });
  }

  const campus = await prisma.campus.findFirst({
    where: { id: campusId, deletedAt: null },
    include: {
      headOffice: true,
      _count: { select: { students: true, teachers: true, classes: true, users: true, feeVouchers: true } },
    },
  });

  if (!campus) {
    return NextResponse.json({ success: false, message: 'Campus not found.' }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: campus });
}

export async function PUT(request, { params }) {
  const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
  if (error) return error;

  if (!isHeadOfficeUser(user)) {
    return NextResponse.json(
      { success: false, message: 'Only Head Office administrators can edit campuses.' },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    const campusId = parseInt(id, 10);
    if (!campusId) {
      return NextResponse.json({ success: false, message: 'Invalid campus ID.' }, { status: 400 });
    }

    const body = await request.json();
    const parsed = campusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, message: parseZodError(parsed.error) }, { status: 400 });
    }

    const existing = await prisma.campus.findFirst({ where: { id: campusId, deletedAt: null } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Campus not found.' }, { status: 404 });
    }

    const updateData = {};
    if (parsed.data.name !== undefined) updateData.name = parsed.data.name.trim();
    if (parsed.data.code !== undefined) {
      const code = parsed.data.code.trim().toUpperCase();
      if (code !== existing.code) {
        const dup = await prisma.campus.findUnique({ where: { code } });
        if (dup) {
          return NextResponse.json({ success: false, message: `Campus code "${code}" is already in use.` }, { status: 409 });
        }
      }
      updateData.code = code;
    }
    if (parsed.data.campusType !== undefined) updateData.campusType = parsed.data.campusType;
    if (parsed.data.principalName !== undefined) updateData.principalName = parsed.data.principalName || null;
    if (parsed.data.email !== undefined) updateData.email = parsed.data.email || null;
    if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone || null;
    if (parsed.data.address !== undefined) updateData.address = parsed.data.address || null;
    if (parsed.data.city !== undefined) updateData.city = parsed.data.city || null;
    if (parsed.data.capacity !== undefined) updateData.capacity = parsed.data.capacity;
    if (parsed.data.isHeadOffice !== undefined) updateData.isHeadOffice = parsed.data.isHeadOffice;
    if (parsed.data.establishedDate !== undefined) {
      updateData.establishedDate = parsed.data.establishedDate ? new Date(parsed.data.establishedDate) : null;
    }
    if (parsed.data.status !== undefined) updateData.status = parsed.data.status;

    const updated = await prisma.campus.update({
      where: { id: campusId },
      data: updateData,
      include: {
        headOffice: { select: { id: true, name: true, code: true } },
        _count: { select: { students: true, teachers: true, classes: true, users: true } },
      },
    });

    await logAudit({
      userId: user.id,
      action: 'CAMPUS_UPDATED',
      module: 'campuses',
      recordId: campusId,
      details: { name: updated.name, code: updated.code, status: updated.status },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ success: true, data: updated, message: 'Campus updated successfully.' });
  } catch (err) {
    console.error('Campus PUT error:', err);
    return NextResponse.json({ success: false, message: 'Failed to update campus.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
  if (error) return error;

  if (!isHeadOfficeUser(user)) {
    return NextResponse.json(
      { success: false, message: 'Only Head Office administrators can delete campuses.' },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    const campusId = parseInt(id, 10);
    if (!campusId) {
      return NextResponse.json({ success: false, message: 'Invalid campus ID.' }, { status: 400 });
    }

    const campus = await prisma.campus.findFirst({ where: { id: campusId, deletedAt: null } });
    if (!campus) {
      return NextResponse.json({ success: false, message: 'Campus not found.' }, { status: 404 });
    }

    const [activeStudents, activeTeachers] = await Promise.all([
      prisma.student.count({ where: { campusId, deletedAt: null } }),
      prisma.teacher.count({ where: { campusId, deletedAt: null } }),
    ]);

    if (activeStudents > 0 || activeTeachers > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot delete campus "${campus.name}" while it has ${activeStudents} student(s) and ${activeTeachers} teacher(s). Reassign or deactivate it instead.`,
        },
        { status: 409 }
      );
    }

    await prisma.campus.update({
      where: { id: campusId },
      data: { status: 'INACTIVE', deletedAt: new Date() },
    });

    await logAudit({
      userId: user.id,
      action: 'CAMPUS_DELETED',
      module: 'campuses',
      recordId: campusId,
      details: { name: campus.name, code: campus.code },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ success: true, message: 'Campus archived successfully.' });
  } catch (err) {
    console.error('Campus DELETE error:', err);
    return NextResponse.json({ success: false, message: 'Failed to delete campus.' }, { status: 500 });
  }
}
