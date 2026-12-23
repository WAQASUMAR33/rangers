import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { resolveCampusScope, resolveWriteCampusId } from '@/lib/campus';
import { ok, created, badRequest, conflict, serverError, logAudit } from '@/lib/helpers';
import { validateBody, feeStructureSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const scope = await resolveCampusScope(request, user);
    const { searchParams } = new URL(request.url);
    const academicYearId = searchParams.get('academicYearId');
    const classId = searchParams.get('classId');
    const categoryId = searchParams.get('categoryId');

    const structures = await prisma.feeStructure.findMany({
      where: {
        ...scope.whereCampus,
        ...(academicYearId ? { academicYearId: Number(academicYearId) } : {}),
        ...(classId ? { classId: Number(classId) } : {}),
        ...(categoryId === 'DEFAULT' ? { categoryId: null } : categoryId ? { categoryId: Number(categoryId) } : {}),
      },
      include: {
        campus: { select: { id: true, name: true, code: true } },
        academicYear: { select: { id: true, name: true } },
        class: { select: { id: true, name: true, code: true, displayOrder: true } },
        section: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, discountType: true, discountValue: true } },
        items: { include: { feeHead: { select: { id: true, name: true, code: true, feeType: true, frequency: true } } } },
      },
      orderBy: [{ classId: 'asc' }, { categoryId: 'asc' }, { createdAt: 'desc' }],
    });

    return ok(structures);
  } catch (err) {
    return serverError(err, 'Failed to load fee structures');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(feeStructureSchema, body);
    if (errors) return badRequest(message, errors);

    const cls = await prisma.class.findUnique({ where: { id: data.classId }, select: { id: true, campusId: true } });
    if (!cls) return badRequest('Selected class does not exist.');

    const effectiveCampusId = await resolveWriteCampusId(request, user, body.campusId, cls.campusId);

    // Prevent duplicate structures for the same Class + Student Category + Session + Campus
    const duplicate = await prisma.feeStructure.findFirst({
      where: {
        academicYearId: data.academicYearId,
        classId: data.classId,
        sectionId: data.sectionId || null,
        categoryId: data.categoryId || null,
        campusId: effectiveCampusId || null,
      },
      include: { category: { select: { name: true } } },
    });
    if (duplicate) {
      return conflict(
        `A fee structure already exists for this class and ${duplicate.category?.name || 'Default (All Categories)'} category. Edit the existing structure instead.`
      );
    }

    const structure = await prisma.feeStructure.create({
      data: {
        name: data.name,
        academicYearId: data.academicYearId,
        campusId: effectiveCampusId,
        classId: data.classId,
        sectionId: data.sectionId || null,
        categoryId: data.categoryId || null,
        effectiveDate: data.effectiveDate ? new Date(`${data.effectiveDate}T00:00:00.000Z`) : new Date(),
        status: 'ACTIVE',
        items: {
          create: data.items.map((item) => ({
            feeHeadId: item.feeHeadId,
            amount: item.amount,
          })),
        },
      },
      include: { items: { include: { feeHead: true } }, class: true, academicYear: true, category: true },
    });

    await logAudit({
      userId: user.id,
      action: 'FEE_STRUCTURE_CREATED',
      module: 'FEES',
      recordId: structure.id,
      details: { name: structure.name, classId: structure.classId, categoryId: structure.categoryId },
    });

    return created(structure, 'Fee structure created');
  } catch (err) {
    return serverError(err, 'Failed to create fee structure');
  }
}
