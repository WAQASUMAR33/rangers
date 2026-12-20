import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const cid = Number(id);
    const existing = await prisma.schoolCircular.findUnique({ where: { id: cid } });
    if (!existing) return notFound('Circular not found');

    const body = await request.json();
    const updated = await prisma.schoolCircular.update({
      where: { id: cid },
      data: {
        ...(body.title ? { title: body.title.trim() } : {}),
        ...(body.category ? { category: body.category } : {}),
        ...(body.content ? { content: body.content.trim() } : {}),
        ...(body.targetScope ? { targetScope: body.targetScope } : {}),
        ...(body.isPublished !== undefined ? { isPublished: Boolean(body.isPublished) } : {}),
      },
    });
    await logAudit({ userId: user.id, action: 'CIRCULAR_UPDATED', module: 'CIRCULARS', recordId: cid });
    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update circular');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const cid = Number(id);
    await prisma.schoolCircular.delete({ where: { id: cid } });
    await logAudit({ userId: user.id, action: 'CIRCULAR_DELETED', module: 'CIRCULARS', recordId: cid });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete circular');
  }
}
