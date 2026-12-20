import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const classId = searchParams.get('classId');
    const subjects = await prisma.subject.findMany({
      where: { ...(classId ? { classId: Number(classId) } : {}) },
      include: { class: { select: { id: true, name: true, code: true } } },
      orderBy: { name: 'asc' },
    });
    return ok(subjects);
  } catch (err) {
    return serverError(err, 'Failed to fetch subjects');
  }
}

export async function POST(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    if (!body.name || !body.code) return badRequest('Subject name and code are required');

    const subject = await prisma.subject.create({
      data: {
        name: body.name.trim(),
        code: body.code.trim().toUpperCase(),
        classId: body.classId ? Number(body.classId) : null,
        description: body.description || null,
        status: 'ACTIVE',
      },
      include: { class: true },
    });
    return created(subject, 'Subject created successfully');
  } catch (err) {
    return serverError(err, 'Failed to create subject');
  }
}
