import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, classSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const academicYearId = searchParams.get('academicYearId');

    const classes = await prisma.class.findMany({
      where: {
        ...(academicYearId ? { academicYearId: Number(academicYearId) } : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        academicYear: { select: { id: true, name: true, isActive: true } },
        sections: {
          include: {
            classTeacher: { select: { id: true, fullName: true, teacherCode: true } },
            _count: { select: { students: true } },
          },
          orderBy: { name: 'asc' },
        },
        subjects: { orderBy: { name: 'asc' } },
        _count: { select: { students: true, sections: true } },
      },
    });

    return ok(classes);
  } catch (err) {
    return serverError(err, 'Failed to load classes');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(classSchema, body);
    if (errors) return badRequest(message, errors);

    const cls = await prisma.class.create({
      data: {
        name: data.name,
        code: data.code.toUpperCase(),
        description: data.description || null,
        maxCapacity: data.maxCapacity,
        displayOrder: data.displayOrder,
        academicYearId: data.academicYearId,
        status: data.status || 'ACTIVE',
      },
      include: { academicYear: true, sections: true },
    });

    await logAudit({
      userId: user.id,
      action: 'CLASS_CREATED',
      module: 'ACADEMICS',
      recordId: cls.id,
      details: { name: cls.name, code: cls.code },
    });

    return created(cls, 'Class created successfully');
  } catch (err) {
    return serverError(err, 'Failed to create class');
  }
}
