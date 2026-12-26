import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, conflict, notFound, serverError, logAudit } from '@/lib/helpers';
import { validateBody, wingSchema } from '@/lib/validation';

export async function GET(request, { params }) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const wing = await prisma.wing.findUnique({
      where: { id: Number(id) },
      include: {
        campus: { select: { id: true, name: true, code: true } },
        vp: { select: { id: true, teacherCode: true, fullName: true, email: true, mobile: true } },
        classes: {
          orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
          select: { id: true, name: true, code: true, status: true },
        },
      },
    });
    if (!wing || wing.deletedAt) return notFound('Wing not found');
    return ok(wing);
  } catch (err) {
    return serverError(err, 'Failed to load wing');
  }
}

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const wingId = Number(id);
    const existing = await prisma.wing.findUnique({ where: { id: wingId } });
    if (!existing || existing.deletedAt) return notFound('Wing not found');

    const body = await request.json();
    const payload = {
      code: body.code ?? existing.code,
      name: body.name ?? existing.name,
      description: body.description !== undefined ? body.description : existing.description,
      vpId: body.vpId !== undefined ? body.vpId : existing.vpId,
      campusId: body.campusId !== undefined ? body.campusId : existing.campusId,
      status: body.status ?? existing.status,
      classIds: Array.isArray(body.classIds) ? body.classIds : undefined,
    };

    const { data, errors, message } = validateBody(wingSchema, payload);
    if (errors) return badRequest(message, errors);

    const code = data.code.toUpperCase();
    const dup = await prisma.wing.findFirst({
      where: { id: { not: wingId }, code },
    });
    if (dup) return conflict(`Wing code "${code}" already exists.`);

    const vpId = data.vpId ? Number(data.vpId) : null;

    await prisma.wing.update({
      where: { id: wingId },
      data: {
        code,
        name: data.name,
        description: data.description || null,
        vpId,
        status: data.status || existing.status,
      },
    });

    if (Array.isArray(body.classIds)) {
      const classIds = body.classIds.map(Number).filter((n) => Number.isFinite(n) && n > 0);
      // Unlink classes no longer selected for this wing
      await prisma.class.updateMany({
        where: { wingId, ...(classIds.length > 0 ? { id: { notIn: classIds } } : {}) },
        data: { wingId: null },
      });
      // Link selected classes to this wing
      if (classIds.length > 0) {
        await prisma.class.updateMany({
          where: { id: { in: classIds } },
          data: { wingId },
        });
      }
    }

    const updated = await prisma.wing.findUnique({
      where: { id: wingId },
      include: {
        campus: { select: { id: true, name: true, code: true } },
        vp: { select: { id: true, teacherCode: true, fullName: true, email: true, mobile: true } },
        classes: { select: { id: true, name: true, code: true } },
      },
    });

    await logAudit({
      userId: user.id,
      action: 'WING_UPDATED',
      module: 'ACADEMICS',
      recordId: wingId,
      details: { code: updated.code, name: updated.name, vpId, classIds: body.classIds },
    });

    return ok(updated, 'Wing updated successfully');
  } catch (err) {
    return serverError(err, 'Failed to update wing');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const wingId = Number(id);
    const existing = await prisma.wing.findUnique({ where: { id: wingId } });
    if (!existing || existing.deletedAt) return notFound('Wing not found');

    await prisma.class.updateMany({
      where: { wingId },
      data: { wingId: null },
    });

    await prisma.wing.update({
      where: { id: wingId },
      data: { deletedAt: new Date(), status: 'INACTIVE' },
    });

    await logAudit({
      userId: user.id,
      action: 'WING_DELETED',
      module: 'ACADEMICS',
      recordId: wingId,
      details: { code: existing.code, name: existing.name },
    });

    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete wing');
  }
}
