import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, studentCategorySchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);
    if (error) return error;

    const categories = await prisma.studentCategory.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { students: true } } },
    });
    return ok(categories);
  } catch (err) {
    return serverError(err, 'Failed to load student categories');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(studentCategorySchema, body);
    if (errors) return badRequest(message, errors);

    const cat = await prisma.studentCategory.create({
      data: {
        name: data.name,
        description: data.description || null,
        discountType: data.discountType,
        discountValue: data.discountValue,
        status: data.status || 'ACTIVE',
      },
    });

    await logAudit({
      userId: user.id,
      action: 'CATEGORY_CREATED',
      module: 'CATEGORIES',
      recordId: cat.id,
      details: { name: cat.name, discountType: cat.discountType, discountValue: Number(cat.discountValue) },
    });

    return created(cat, 'Student category created successfully');
  } catch (err) {
    return serverError(err, 'Failed to create student category');
  }
}
