import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/permissions';
import { verifyPassword, hashPassword } from '@/lib/auth';
import { ok, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, changePasswordSchema } from '@/lib/validation';

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(changePasswordSchema, body);
    if (errors) return badRequest(message, errors);

    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    const valid = await verifyPassword(data.currentPassword, dbUser.passwordHash);
    if (!valid) {
      return badRequest('Current password is incorrect.');
    }

    const passwordHash = await hashPassword(data.newPassword);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

    await logAudit({
      userId: user.id,
      action: 'PASSWORD_CHANGED',
      module: 'AUTH',
      recordId: user.id,
    });

    return ok({ message: 'Password updated successfully.' });
  } catch (err) {
    return serverError(err, 'Failed to change password');
  }
}
