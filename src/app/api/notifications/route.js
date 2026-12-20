import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/permissions';
import { ok, serverError, parsePagination } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const { skip, limit, page } = parsePagination(searchParams, 20);

    const [items, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where: { userId: user.id } }),
      prisma.notification.count({ where: { userId: user.id, isRead: false } }),
    ]);

    return ok({ items, unreadCount }, { page, limit, total });
  } catch (err) {
    return serverError(err, 'Failed to fetch notifications');
  }
}
