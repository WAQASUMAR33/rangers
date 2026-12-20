import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/permissions';
import { ok, badRequest, serverError } from '@/lib/helpers';

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { token, platform = 'ANDROID' } = await request.json();
    if (!token || typeof token !== 'string' || token.length < 10) {
      return badRequest('Valid FCM device token is required');
    }

    const record = await prisma.deviceToken.upsert({
      where: { token },
      update: { userId: user.id, platform, isActive: true },
      create: { userId: user.id, token, platform, isActive: true },
    });

    return ok(record);
  } catch (err) {
    return serverError(err, 'Failed to register device token');
  }
}
