import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import { requireAuth, isHeadOfficeUser } from '@/lib/permissions';
import { ACTIVE_CAMPUS_COOKIE, resolveCampusScope } from '@/lib/campus';

export async function GET(request) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const scope = await resolveCampusScope(request, user);
  let activeCampus = null;
  if (scope.campusId) {
    activeCampus = await prisma.campus.findFirst({
      where: { id: scope.campusId, deletedAt: null },
      select: { id: true, name: true, code: true, campusType: true, city: true },
    });
  }

  return NextResponse.json({
    success: true,
    data: {
      activeCampusId: scope.campusId ? String(scope.campusId) : 'ALL',
      activeCampus,
      isAllCampuses: scope.isAllCampuses,
      isHeadOffice: scope.isHeadOffice,
    },
  });
}

export async function POST(request) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  if (!isHeadOfficeUser(user)) {
    return NextResponse.json(
      { success: false, message: 'Campus-scoped accounts cannot switch to other campuses.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const raw = body?.campusId;
    const cookieStore = await cookies();

    if (!raw || raw === 'ALL' || raw === 'all') {
      cookieStore.set(ACTIVE_CAMPUS_COOKIE, 'ALL', {
        httpOnly: false,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
      return NextResponse.json({
        success: true,
        data: { activeCampusId: 'ALL', activeCampus: null, isAllCampuses: true },
      });
    }

    const parsed = parseInt(raw, 10);
    const campus = await prisma.campus.findFirst({
      where: { id: parsed, deletedAt: null },
      select: { id: true, name: true, code: true, campusType: true, city: true },
    });

    if (!campus) {
      return NextResponse.json({ success: false, message: 'Selected campus not found.' }, { status: 404 });
    }

    cookieStore.set(ACTIVE_CAMPUS_COOKIE, String(campus.id), {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });

    return NextResponse.json({
      success: true,
      data: { activeCampusId: String(campus.id), activeCampus: campus, isAllCampuses: false },
    });
  } catch (err) {
    console.error('Campus context POST error:', err);
    return NextResponse.json({ success: false, message: 'Failed to switch campus context.' }, { status: 500 });
  }
}
