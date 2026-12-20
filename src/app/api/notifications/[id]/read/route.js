import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/permissions';
import { ok, notFound, serverError } from '@/lib/helpers';

export async function PUT(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const notif = await prisma.notification.findFirst({
      where: { id: Number(id), userId: user.id },
    });
    if (!notif) return notFound('Notification not found');

    const updated = await prisma.notification.update({
      where: { id: notif.id },
      data: { isRead: true, readAt: new Date() },
    });

    return ok(updated);
  } catch (err) {
    return serverError(err, 'Failed to mark notification as read');
  }
}
