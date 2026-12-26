import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { resolveCampusScope, resolveWriteCampusId } from '@/lib/campus';
import { ok, created, badRequest, conflict, serverError, logAudit } from '@/lib/helpers';
import { validateBody, wingSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const scope = await resolveCampusScope(request, user);
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const status = searchParams.get('status') || '';

    const wings = await prisma.wing.findMany({
      where: {
        deletedAt: null,
        ...scope.whereCampus,
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { code: { contains: search } },
                { description: { contains: search } },
                { vp: { fullName: { contains: search } } },
              ],
            }
          : {}),
      },
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
      include: {
        campus: { select: { id: true, name: true, code: true } },
        vp: {
          select: {
            id: true,
            teacherCode: true,
            fullName: true,
            email: true,
            mobile: true,
            staffCategory: { select: { id: true, name: true, code: true } },
          },
        },
        classes: {
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
          select: {
            id: true,
            name: true,
            code: true,
            status: true,
            sectionHead: { select: { id: true, title: true, fullName: true } },
            _count: {
              select: {
                sections: true,
                students: { where: { deletedAt: null, admissionStatus: 'ACTIVE' } },
              },
            },
          },
        },
      },
    });

    const enriched = wings.map((w) => ({
      ...w,
      totalClasses: w.classes.length,
      totalSections: w.classes.reduce((sum, c) => sum + (c._count?.sections || 0), 0),
      totalStudents: w.classes.reduce((sum, c) => sum + (c._count?.students || 0), 0),
    }));

    return ok(enriched);
  } catch (err) {
    return serverError(err, 'Failed to load wings');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(wingSchema, body);
    if (errors) return badRequest(message, errors);

    const code = data.code.toUpperCase();
    const dup = await prisma.wing.findUnique({ where: { code } });
    if (dup) {
      return conflict(`Wing code "${code}" already exists.`);
    }

    const effectiveCampusId = await resolveWriteCampusId(request, user, data.campusId || null);
    const vpId = data.vpId ? Number(data.vpId) : null;
    const classIds = (data.classIds || []).map(Number).filter((n) => Number.isFinite(n) && n > 0);

    const wing = await prisma.wing.create({
      data: {
        code,
        name: data.name,
        description: data.description || null,
        vpId,
        campusId: effectiveCampusId,
        status: data.status || 'ACTIVE',
      },
    });

    if (classIds.length > 0) {
      await prisma.class.updateMany({
        where: { id: { in: classIds } },
        data: { wingId: wing.id },
      });
    }

    const fullWing = await prisma.wing.findUnique({
      where: { id: wing.id },
      include: {
        campus: { select: { id: true, name: true, code: true } },
        vp: { select: { id: true, teacherCode: true, fullName: true, email: true, mobile: true } },
        classes: { select: { id: true, name: true, code: true } },
      },
    });

    await logAudit({
      userId: user.id,
      action: 'WING_CREATED',
      module: 'ACADEMICS',
      recordId: wing.id,
      details: { code: wing.code, name: wing.name, vpId, classIds },
    });

    return created(fullWing, 'Wing created successfully');
  } catch (err) {
    return serverError(err, 'Failed to create wing');
  }
}
