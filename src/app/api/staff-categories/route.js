import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, conflict, serverError, logAudit } from '@/lib/helpers';
import { validateBody, staffCategorySchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || '';
    const status = searchParams.get('status') || '';

    const categories = await prisma.staffCategory.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { code: { contains: search } },
                { description: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            staff: { where: { deletedAt: null } },
          },
        },
      },
    });

    return ok(categories);
  } catch (err) {
    return serverError(err, 'Failed to load staff categories');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(staffCategorySchema, body);
    if (errors) return badRequest(message, errors);

    const normalizedCode = data.code.toUpperCase();

    const existing = await prisma.staffCategory.findFirst({
      where: {
        OR: [{ name: data.name }, { code: normalizedCode }],
      },
    });
    if (existing) {
      return conflict(
        existing.code === normalizedCode
          ? `Staff category code "${normalizedCode}" already exists.`
          : `Staff category "${data.name}" already exists.`
      );
    }

    const cat = await prisma.staffCategory.create({
      data: {
        name: data.name,
        code: normalizedCode,
        description: data.description || null,
        status: data.status || 'ACTIVE',
      },
      include: {
        _count: {
          select: {
            staff: { where: { deletedAt: null } },
          },
        },
      },
    });

    await logAudit({
      userId: user.id,
      action: 'STAFF_CATEGORY_CREATED',
      module: 'STAFF_CATEGORIES',
      recordId: cat.id,
      details: { name: cat.name, code: cat.code },
    });

    return created(cat, 'Staff category created successfully');
  } catch (err) {
    return serverError(err, 'Failed to create staff category');
  }
}
