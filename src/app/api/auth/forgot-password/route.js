import prisma from '@/lib/prisma';
import { generateRandomToken, sha256 } from '@/lib/auth';
import { ok, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, forgotPasswordSchema } from '@/lib/validation';

export async function POST(request) {
  try {
    const body = await request.json();
    const { data, errors, message } = validateBody(forgotPasswordSchema, body);
    if (errors) return badRequest(message, errors);

    const user = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });

    let devToken = undefined;
    if (user && user.isActive && !user.deletedAt) {
      const rawToken = generateRandomToken(24);
      const tokenHash = sha256(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });

      await logAudit({
        userId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        module: 'AUTH',
        recordId: user.id,
      });

      if (process.env.NODE_ENV !== 'production') {
        devToken = rawToken;
      }
    }

    return ok({
      message: 'If an account with that email exists, password reset instructions have been issued.',
      ...(devToken ? { resetToken: devToken } : {}),
    });
  } catch (err) {
    return serverError(err, 'Failed to process password reset request');
  }
}
