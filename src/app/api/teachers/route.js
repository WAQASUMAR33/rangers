import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { resolveCampusScope, resolveWriteCampusId } from '@/lib/campus';
import { hashPassword } from '@/lib/auth';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, teacherSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const scope = await resolveCampusScope(request, user);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const staffCategoryId = searchParams.get('staffCategoryId') || '';
    const staffCategoryCode = searchParams.get('staffCategoryCode') || '';
    const designation = (searchParams.get('designation') || '').trim();
    const categoryCodes = staffCategoryCode
      ? staffCategoryCode.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean)
      : [];

    const andConditions = [];
    if (search) {
      andConditions.push({
        OR: [
          { fullName: { contains: search } },
          { email: { contains: search } },
          { teacherCode: { contains: search } },
          { mobile: { contains: search } },
        ],
      });
    }
    if (designation) {
      andConditions.push({
        OR: [
          { staffCategory: { name: { contains: designation } } },
          { staffCategory: { code: { contains: designation } } },
          { qualification: { contains: designation } },
        ],
      });
    }

    const teachers = await prisma.teacher.findMany({
      where: {
        deletedAt: null,
        ...scope.whereCampus,
        ...(status ? { status } : {}),
        ...(staffCategoryId ? { staffCategoryId: Number(staffCategoryId) } : {}),
        ...(categoryCodes.length > 0 ? { staffCategory: { code: { in: categoryCodes } } } : {}),
        ...(andConditions.length > 0 ? { AND: andConditions } : {}),
      },
      include: {
        campus: { select: { id: true, name: true, code: true } },
        staffCategory: { select: { id: true, name: true, code: true } },
        user: { select: { id: true, email: true, isActive: true, lastLoginAt: true } },
        assignments: {
          include: {
            class: { select: { id: true, name: true } },
            section: { select: { id: true, name: true } },
            subject: { select: { id: true, name: true } },
          },
        },
        classTeacherOf: {
          include: { class: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return ok(teachers);
  } catch (err) {
    return serverError(err, 'Failed to fetch teachers');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(teacherSchema, body);
    if (errors) return badRequest(message, errors);

    const teacherRole = await prisma.role.findUnique({ where: { name: 'TEACHER' } });
    if (!teacherRole) return badRequest('TEACHER role not configured in database');

    const count = await prisma.teacher.count();
    const teacherCode = `TCH-${String(count + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;
    const passwordHash = await hashPassword(data.password || 'Teacher@12345');
    const effectiveCampusId = await resolveWriteCampusId(request, user, body.campusId);

    const teacher = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email: data.email.toLowerCase(),
          passwordHash,
          fullName: data.fullName,
          phone: data.mobile,
          roleId: teacherRole.id,
          campusId: effectiveCampusId,
          isActive: data.status !== 'INACTIVE',
        },
      });
      return tx.teacher.create({
        data: {
          teacherCode,
          userId: u.id,
          campusId: effectiveCampusId,
          staffCategoryId: data.staffCategoryId ? Number(data.staffCategoryId) : null,
          fullName: data.fullName,
          email: data.email.toLowerCase(),
          mobile: data.mobile,
          cnic: data.cnic || null,
          address: data.address || null,
          qualification: data.qualification || null,
          joiningDate: data.joiningDate ? new Date(data.joiningDate) : new Date(),
          status: data.status || 'ACTIVE',
        },
        include: {
          user: { select: { id: true, email: true, isActive: true } },
          staffCategory: { select: { id: true, name: true, code: true } },
        },
      });
    });

    await logAudit({
      userId: user.id,
      action: 'TEACHER_CREATED',
      module: 'TEACHERS',
      recordId: teacher.id,
      details: { teacherCode: teacher.teacherCode, fullName: teacher.fullName },
    });

    return created(teacher, 'Teacher created successfully');
  } catch (err) {
    return serverError(err, 'Failed to create teacher');
  }
}
