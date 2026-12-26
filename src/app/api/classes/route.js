import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { resolveCampusScope, resolveWriteCampusId } from '@/lib/campus';
import { ok, created, badRequest, conflict, serverError, logAudit } from '@/lib/helpers';
import { validateBody, classSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const scope = await resolveCampusScope(request, user);
    const { searchParams } = new URL(request.url);
    const academicYearId = searchParams.get('academicYearId');

    const classes = await prisma.class.findMany({
      where: {
        ...scope.whereCampus,
        ...(academicYearId ? { academicYearId: Number(academicYearId) } : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        campus: { select: { id: true, name: true, code: true } },
        wing: {
          select: {
            id: true,
            code: true,
            name: true,
            vp: { select: { id: true, teacherCode: true, fullName: true } },
          },
        },
        sectionHead: { select: { id: true, code: true, title: true, fullName: true, phone: true } },
        classIncharge: { select: { id: true, teacherCode: true, fullName: true, mobile: true } },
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

    const effectiveCampusId = await resolveWriteCampusId(request, user, body.campusId);
    const classInchargeId = data.classInchargeId ? Number(data.classInchargeId) : null;

    // Enforce single-class rule: a Class Incharge can only be assigned to ONE class per academic year
    if (classInchargeId) {
      const existingIncharge = await prisma.class.findFirst({
        where: { classInchargeId, academicYearId: data.academicYearId },
        include: { classIncharge: { select: { fullName: true } } },
      });
      if (existingIncharge) {
        return conflict(
          `${existingIncharge.classIncharge?.fullName || 'This teacher'} is already assigned as Class Incharge of "${existingIncharge.name}". A Class Incharge can only manage a single class.`
        );
      }
    }

    const cls = await prisma.class.create({
      data: {
        name: data.name,
        code: data.code.toUpperCase(),
        description: data.description || null,
        maxCapacity: data.maxCapacity,
        displayOrder: data.displayOrder,
        academicYearId: data.academicYearId,
        campusId: effectiveCampusId,
        wingId: data.wingId ? Number(data.wingId) : null,
        sectionHeadId: data.sectionHeadId ? Number(data.sectionHeadId) : null,
        classInchargeId,
        status: data.status || 'ACTIVE',
      },
      include: {
        academicYear: true,
        sections: true,
        campus: { select: { id: true, name: true, code: true } },
        wing: {
          select: {
            id: true,
            code: true,
            name: true,
            vp: { select: { id: true, teacherCode: true, fullName: true } },
          },
        },
        sectionHead: { select: { id: true, code: true, title: true, fullName: true } },
        classIncharge: { select: { id: true, teacherCode: true, fullName: true, mobile: true } },
      },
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
