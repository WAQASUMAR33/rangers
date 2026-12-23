import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, notFound, conflict, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const structId = Number(id);
    const existing = await prisma.feeStructure.findUnique({ where: { id: structId } });
    if (!existing) return notFound('Fee structure not found');

    const body = await request.json();

    // Prevent two structures for the same Class + Student Category + Session + Campus
    const nextClassId = body.classId ? Number(body.classId) : existing.classId;
    const nextYearId = body.academicYearId ? Number(body.academicYearId) : existing.academicYearId;
    const nextCategoryId =
      body.categoryId !== undefined ? (body.categoryId ? Number(body.categoryId) : null) : existing.categoryId;
    const duplicate = await prisma.feeStructure.findFirst({
      where: {
        id: { not: structId },
        academicYearId: nextYearId,
        classId: nextClassId,
        sectionId: existing.sectionId,
        categoryId: nextCategoryId,
        campusId: existing.campusId,
      },
    });
    if (duplicate) {
      return conflict('Another fee structure already exists for this class and student category.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (Array.isArray(body.items) && body.items.length > 0) {
        await tx.feeStructureItem.deleteMany({ where: { feeStructureId: structId } });
        await tx.feeStructureItem.createMany({
          data: body.items.map((it) => ({
            feeStructureId: structId,
            feeHeadId: Number(it.feeHeadId),
            amount: Number(it.amount),
          })),
        });
      }

      return tx.feeStructure.update({
        where: { id: structId },
        data: {
          ...(body.name ? { name: body.name.trim() } : {}),
          ...(body.academicYearId ? { academicYearId: Number(body.academicYearId) } : {}),
          ...(body.classId ? { classId: Number(body.classId) } : {}),
          ...(body.categoryId !== undefined ? { categoryId: body.categoryId ? Number(body.categoryId) : null } : {}),
          ...(body.status ? { status: body.status } : {}),
        },
        include: { items: { include: { feeHead: true } }, class: true, academicYear: true, category: true },
      });
    });

    await logAudit({ userId: user.id, action: 'FEE_STRUCTURE_UPDATED', module: 'FEES', recordId: structId, details: body });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update fee structure');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const structId = Number(id);
    const assignCount = await prisma.studentFeeAssignment.count({ where: { feeStructureId: structId } });
    if (assignCount > 0) {
      return badRequest('Cannot delete fee structure assigned to students. Deactivate it instead.');
    }

    await prisma.feeStructure.delete({ where: { id: structId } });
    await logAudit({ userId: user.id, action: 'FEE_STRUCTURE_DELETED', module: 'FEES', recordId: structId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete fee structure');
  }
}
