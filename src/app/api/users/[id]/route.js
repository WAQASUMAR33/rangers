import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES, isHeadOfficeUser } from '@/lib/permissions';
import { hashPassword } from '@/lib/auth';
import { ok, notFound, serverError, logAudit } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const targetId = Number(id);
    const existing = await prisma.user.findUnique({ where: { id: targetId } });
    if (!existing) return notFound('User not found');

    const body = await request.json();
    const updateData = {};
    if (body.fullName) updateData.fullName = body.fullName;
    if (body.phone !== undefined) updateData.phone = body.phone;
    if (body.roleId) updateData.roleId = Number(body.roleId);
    if (body.campusId !== undefined && isHeadOfficeUser(user)) {
      updateData.campusId = body.campusId ? Number(body.campusId) : null;
    }
    if (body.isActive !== undefined) updateData.isActive = Boolean(body.isActive);
    if (body.newPassword && body.newPassword.length >= 8) {
      updateData.passwordHash = await hashPassword(body.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: updateData,
      select: { id: true, email: true, fullName: true, phone: true, campusId: true, isActive: true, role: true, campus: { select: { id: true, name: true, code: true } } },
    });

    if (body.isActive === false) {
      await prisma.userSession.updateMany({
        where: { userId: targetId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await logAudit({
      userId: user.id,
      action: 'USER_UPDATED',
      module: 'USERS',
      recordId: targetId,
      details: { isActive: body.isActive, passwordReset: Boolean(body.newPassword) },
    });

    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to update user');
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { id } = await params;
    const targetId = Number(id);
    if (targetId === user.id) {
      return notFound('You cannot delete your own active admin account.');
    }

    await prisma.$transaction([
      prisma.user.update({ where: { id: targetId }, data: { isActive: false, deletedAt: new Date() } }),
      prisma.userSession.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);

    await logAudit({ userId: user.id, action: 'USER_DELETED', module: 'USERS', recordId: targetId });
    return ok({ deleted: true });
  } catch (err) {
    return serverError(err, 'Failed to delete user');
  }
}
