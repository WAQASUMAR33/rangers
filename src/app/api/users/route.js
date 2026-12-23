import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES, isHeadOfficeUser } from '@/lib/permissions';
import { resolveCampusScope } from '@/lib/campus';
import { hashPassword } from '@/lib/auth';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const scope = await resolveCampusScope(request, user);
    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role');
    const search = searchParams.get('search') || '';

    const [users, roles, campuses] = await Promise.all([
      prisma.user.findMany({
        where: {
          deletedAt: null,
          ...scope.whereCampus,
          ...(role ? { role: { name: role } } : {}),
          ...(search
            ? {
                OR: [
                  { fullName: { contains: search } },
                  { email: { contains: search } },
                  { phone: { contains: search } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          campusId: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          role: { select: { id: true, name: true, displayName: true } },
          campus: { select: { id: true, name: true, code: true } },
          parent: { select: { id: true, _count: { select: { students: true } } } },
          teacher: { select: { id: true, teacherCode: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.role.findMany({ orderBy: { id: 'asc' } }),
      prisma.campus.findMany({ where: { deletedAt: null, status: 'ACTIVE' }, orderBy: { name: 'asc' }, select: { id: true, name: true, code: true } }),
    ]);

    return ok({ users, roles, campuses });
  } catch (err) {
    return serverError(err, 'Failed to load users');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    if (!body.email || !body.fullName || !body.roleId || !body.password) {
      return badRequest('fullName, email, password, and roleId are required');
    }

    const passwordHash = await hashPassword(body.password);
    const role = await prisma.role.findUnique({ where: { id: Number(body.roleId) } });
    if (!role) return badRequest('Invalid roleId');

    const headOffice = isHeadOfficeUser(user);
    const isHoRole = role.name === 'SUPER_ADMIN' || role.name === 'HEAD_OFFICE_ADMIN';
    const assignedCampusId = isHoRole
      ? null
      : headOffice
        ? (body.campusId ? Number(body.campusId) : null)
        : user.campusId || null;

    const newUser = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email: body.email.toLowerCase().trim(),
          passwordHash,
          fullName: body.fullName.trim(),
          phone: body.phone || null,
          roleId: role.id,
          campusId: assignedCampusId,
          isActive: body.isActive !== false,
        },
        include: { role: true, campus: { select: { id: true, name: true, code: true } } },
      });

      if (role.name === 'PARENT') {
        await tx.parent.create({
          data: {
            userId: u.id,
            fullName: u.fullName,
            primaryMobile: body.phone || 'N/A',
            email: u.email,
            cnic: body.cnic || null,
          },
        });
      }
      return u;
    });

    await logAudit({
      userId: user.id,
      action: 'USER_CREATED',
      module: 'USERS',
      recordId: newUser.id,
      details: { email: newUser.email, role: role.name },
    });

    return created({ id: newUser.id, email: newUser.email, fullName: newUser.fullName, role: role.name });
  } catch (err) {
    return serverError(err, 'Failed to create user');
  }
}
