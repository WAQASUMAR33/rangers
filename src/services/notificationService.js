import prisma from '@/lib/prisma';

/**
 * Dispatches an in-app notification and optional FCM push notification.
 * Never exposes sensitive student financial details in lock-screen push text.
 */
export async function sendNotification({
  userId,
  type,
  title,
  message,
  targetType = null,
  targetId = null,
  pushSafeBody = null,
}) {
  const notification = await prisma.notification.create({
    data: {
      userId: Number(userId),
      type,
      title,
      message,
      targetType,
      targetId: targetId != null ? String(targetId) : null,
      deliveries: {
        create: [{ channel: 'IN_APP', status: 'SENT', sentAt: new Date() }],
      },
    },
  });

  // Attempt FCM push if device tokens exist
  try {
    const tokens = await prisma.deviceToken.findMany({
      where: { userId: Number(userId), isActive: true },
    });

    if (tokens.length > 0) {
      const fcmServerKey = process.env.FCM_SERVER_KEY;
      const pushBody = pushSafeBody || 'You have a new update in Rangers School Portal.';

      if (fcmServerKey) {
        const res = await fetch('https://fcm.googleapis.com/fcm/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `key=${fcmServerKey}`,
          },
          body: JSON.stringify({
            registration_ids: tokens.map((t) => t.token),
            notification: { title, body: pushBody },
            data: {
              notificationId: String(notification.id),
              type,
              targetType: targetType || '',
              targetId: targetId != null ? String(targetId) : '',
            },
          }),
        });

        await prisma.notificationDelivery.create({
          data: {
            notificationId: notification.id,
            channel: 'PUSH',
            status: res.ok ? 'SENT' : 'FAILED',
            sentAt: res.ok ? new Date() : null,
            errorMessage: res.ok ? null : `FCM HTTP ${res.status}`,
          },
        });
      } else {
        await prisma.notificationDelivery.create({
          data: {
            notificationId: notification.id,
            channel: 'PUSH',
            status: 'PENDING',
            errorMessage: 'FCM_SERVER_KEY not configured (sandbox/dev mode)',
          },
        });
      }
    }
  } catch (err) {
    await prisma.notificationDelivery.create({
      data: {
        notificationId: notification.id,
        channel: 'PUSH',
        status: 'FAILED',
        errorMessage: String(err?.message || 'Push delivery error').slice(0, 250),
      },
    });
  }

  return notification;
}

/**
 * Notify all linked parent user accounts for a given studentId.
 */
export async function notifyStudentParents(studentId, payload) {
  const links = await prisma.studentParent.findMany({
    where: { studentId: Number(studentId) },
    include: { parent: true },
  });

  const results = [];
  for (const link of links) {
    if (link.parent?.userId) {
      const n = await sendNotification({
        userId: link.parent.userId,
        ...payload,
      });
      results.push(n);
    }
  }
  return results;
}
