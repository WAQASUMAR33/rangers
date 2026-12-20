import prisma from '@/lib/prisma';
import { sha256, hashPassword } from '@/lib/auth';
import { ok, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, resetPasswordSchema } from '@/lib/validation';

export async function POST(request) {
  try {
    const body = await request.json();
    const { data, errors, message } = validateBody(resetPasswordSchema, body);
    if (errors) return badRequest(message, errors);

    const tokenHash = sha256(data.token);
    const resetRecord = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
      return badRequest('Invalid or expired password reset token.');
    }

    const passwordHash = await hashPassword(data.newPassword);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: resetRecord.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetRecord.id },
        data: { usedAt: new Date() },
      }),
      prisma.userSession.updateMany({
        where: { userId: resetRecord.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await logAudit({
      userId: resetRecord.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      module: 'AUTH',
      recordId: resetRecord.userId,
    });

    return ok({ message: 'Password has been reset successfully. You may now log in.' });
  } catch (err) {
    return serverError(err, 'Failed to reset password');
  }
}
