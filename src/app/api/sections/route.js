import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, notFound, serverError, logAudit } from '@/lib/helpers';
import { validateBody, sectionSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const classId = searchParams.get('classId');
    const academicYearId = searchParams.get('academicYearId');

    const sections = await prisma.section.findMany({
      where: {
        ...(classId ? { classId: Number(classId) } : {}),
        ...(academicYearId ? { academicYearId: Number(academicYearId) } : {}),
      },
      include: {
        class: { select: { id: true, name: true, code: true } },
        classTeacher: { select: { id: true, fullName: true, teacherCode: true } },
        _count: { select: { students: true } },
      },
      orderBy: [{ classId: 'asc' }, { name: 'asc' }],
    });
    return ok(sections);
  } catch (err) {
    return serverError(err, 'Failed to load sections');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(sectionSchema, body);
    if (errors) return badRequest(message, errors);

    const cls = await prisma.class.findUnique({ where: { id: data.classId } });
    if (!cls) return notFound('Parent class not found');

    const section = await prisma.section.create({
      data: {
        name: data.name,
        classId: data.classId,
        academicYearId: data.academicYearId || cls.academicYearId,
        capacity: data.capacity,
        classTeacherId: data.classTeacherId || null,
        status: data.status || 'ACTIVE',
      },
      include: { class: true, classTeacher: true },
    });

    await logAudit({
      userId: user.id,
      action: 'SECTION_CREATED',
      module: 'ACADEMICS',
      recordId: section.id,
      details: { classId: section.classId, name: section.name },
    });

    return created(section, 'Section created successfully');
  } catch (err) {
    return serverError(err, 'Failed to create section');
  }
}
