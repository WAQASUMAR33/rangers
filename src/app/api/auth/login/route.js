import prisma from '@/lib/prisma';
import { verifyPassword, createSession, setSessionCookie } from '@/lib/auth';
import { ok, badRequest, unauthorized, serverError, checkRateLimit, getClientIp, logAudit } from '@/lib/helpers';
import { validateBody, loginSchema } from '@/lib/validation';

export async function POST(request) {
  try {
    const ip = getClientIp(request) || 'local';
    const rl = checkRateLimit(`login:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      return badRequest('Too many login attempts. Please wait a minute and try again.');
    }

    const body = await request.json();
    const { data, errors, message } = validateBody(loginSchema, body);
    if (errors) return badRequest(message, errors);

    const user = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
      include: {
        role: {
          include: {
            permissions: { include: { permission: true } },
          },
        },
        teacher: true,
        parent: {
          include: {
            students: {
              include: {
                student: { include: { class: true, section: true, category: true } },
              },
            },
          },
        },
      },
    });

    if (!user || user.deletedAt) {
      return unauthorized('Invalid email or password.');
    }
    if (!user.isActive) {
      return unauthorized('Your account has been deactivated. Please contact the school administrator.');
    }

    const valid = await verifyPassword(data.password, user.passwordHash);
    if (!valid) {
      return unauthorized('Invalid email or password.');
    }

    const { token, expiresAt } = await createSession({
      user,
      userAgent: request.headers.get('user-agent'),
      ipAddress: ip,
    });

    await setSessionCookie(token, expiresAt);

    await logAudit({
      userId: user.id,
      action: 'USER_LOGIN',
      module: 'AUTH',
      recordId: user.id,
      ipAddress: ip,
    });

    return ok({
      token,
      expiresAt,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role.name,
        roleDisplayName: user.role.displayName,
        permissions: user.role.permissions.map((rp) => rp.permission.code),
        teacher: user.teacher || null,
        parent: user.parent || null,
      },
    });
  } catch (err) {
    return serverError(err, 'Login failed');
  }
}
