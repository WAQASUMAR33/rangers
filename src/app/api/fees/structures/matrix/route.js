import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { resolveWriteCampusId } from '@/lib/campus';
import { ok, badRequest, serverError, logAudit, parseZodError } from '@/lib/helpers';

const nullableId = z.preprocess(
  (v) => (v === '' || v === null || v === undefined || v === 'DEFAULT' ? null : Number(v)),
  z.number().int().positive().nullable()
);

const matrixSchema = z.object({
  academicYearId: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive(),
  campusId: nullableId.optional(),
  effectiveDate: z.string().optional().nullable(),
  columns: z
    .array(
      z.object({
        categoryId: nullableId,
        items: z.array(
          z.object({
            feeHeadId: z.coerce.number().int().positive(),
            amount: z.coerce.number().min(0, 'Amount cannot be negative').max(10000000),
          })
        ),
      })
    )
    .min(1, 'At least one category column is required'),
});

/**
 * Saves a full Class x Student Category fee matrix in one atomic transaction.
 * Each column (Default or a specific Student Category) becomes / updates one FeeStructure for the class.
 */
export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const parsed = matrixSchema.safeParse(body);
    if (!parsed.success) return badRequest(parseZodError(parsed.error));
    const data = parsed.data;

    const [cls, year, categories] = await Promise.all([
      prisma.class.findUnique({ where: { id: data.classId }, select: { id: true, name: true, campusId: true } }),
      prisma.academicYear.findUnique({ where: { id: data.academicYearId }, select: { id: true, name: true } }),
      prisma.studentCategory.findMany({ select: { id: true, name: true } }),
    ]);
    if (!cls) return badRequest('Selected class does not exist.');
    if (!year) return badRequest('Selected academic year does not exist.');

    const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
    for (const col of data.columns) {
      if (col.categoryId && !categoryNames.has(col.categoryId)) {
        return badRequest(`Student category #${col.categoryId} does not exist.`);
      }
      const headIds = col.items.map((i) => i.feeHeadId);
      if (new Set(headIds).size !== headIds.length) {
        return badRequest('A fee head can only appear once per category column.');
      }
    }

    const campusId = await resolveWriteCampusId(request, user, data.campusId, cls.campusId);
    const effectiveDate = data.effectiveDate ? new Date(`${data.effectiveDate}T00:00:00.000Z`) : new Date();

    const summary = await prisma.$transaction(async (tx) => {
      const out = { created: 0, updated: 0, skipped: 0 };

      for (const col of data.columns) {
        const items = col.items.filter((i) => Number(i.amount) > 0);
        const existing = await tx.feeStructure.findFirst({
          where: {
            academicYearId: data.academicYearId,
            classId: data.classId,
            sectionId: null,
            categoryId: col.categoryId,
            campusId: campusId || null,
          },
          orderBy: { id: 'desc' },
        });

        if (items.length === 0) {
          out.skipped += 1;
          continue;
        }

        const categoryLabel = col.categoryId ? categoryNames.get(col.categoryId) : 'Default (All Categories)';

        if (existing) {
          await tx.feeStructureItem.deleteMany({ where: { feeStructureId: existing.id } });
          await tx.feeStructureItem.createMany({
            data: items.map((i) => ({ feeStructureId: existing.id, feeHeadId: i.feeHeadId, amount: i.amount })),
          });
          await tx.feeStructure.update({
            where: { id: existing.id },
            data: { status: 'ACTIVE' },
          });
          out.updated += 1;
        } else {
          await tx.feeStructure.create({
            data: {
              name: `${cls.name} — ${categoryLabel} (${year.name})`,
              academicYearId: data.academicYearId,
              classId: data.classId,
              categoryId: col.categoryId,
              campusId: campusId || null,
              effectiveDate,
              status: 'ACTIVE',
              items: { create: items.map((i) => ({ feeHeadId: i.feeHeadId, amount: i.amount })) },
            },
          });
          out.created += 1;
        }
      }

      return out;
    });

    await logAudit({
      userId: user.id,
      action: 'FEE_STRUCTURE_MATRIX_SAVED',
      module: 'FEES',
      recordId: cls.id,
      details: { classId: cls.id, academicYearId: year.id, campusId, ...summary },
    });

    return ok(summary);
  } catch (err) {
    return serverError(err, 'Failed to save category-wise fee structures');
  }
}
