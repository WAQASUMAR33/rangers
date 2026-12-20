import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, feeStructureSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const structures = await prisma.feeStructure.findMany({
      include: {
        academicYear: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        items: { include: { feeHead: { select: { id: true, name: true, feeType: true } } } },
      },
      orderBy: [{ classId: 'asc' }, { createdAt: 'desc' }],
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

    const structure = await prisma.feeStructure.create({
      data: {
        name: data.name,
        academicYearId: data.academicYearId,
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
      include: { items: { include: { feeHead: true } }, class: true, academicYear: true },
    });

    await logAudit({
      userId: user.id,
      action: 'FEE_STRUCTURE_CREATED',
      module: 'FEES',
      recordId: structure.id,
      details: { name: structure.name, classId: structure.classId },
    });

    return created(structure, 'Fee structure created');
  } catch (err) {
    return serverError(err, 'Failed to create fee structure');
  }
}
