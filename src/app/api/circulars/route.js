import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES, ROLES, getParentChildIds } from '@/lib/permissions';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, circularSchema } from '@/lib/validation';
import { sendNotification } from '@/services/notificationService';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    let where = { isPublished: true };
    if (ADMIN_ROLES.includes(user.role)) {
      where = {};
    } else if (user.role === ROLES.PARENT) {
      const childIds = await getParentChildIds(user);
      const children = await prisma.student.findMany({
        where: { id: { in: childIds } },
        select: { classId: true },
      });
      const classIds = [...new Set(children.map((c) => c.classId))];
      where = {
        isPublished: true,
        OR: [
          { targetScope: 'ALL' },
          { targets: { some: { classId: { in: classIds.length > 0 ? classIds : [-1] } } } },
        ],
      };
    }

    const circulars = await prisma.schoolCircular.findMany({
      where,
      include: {
        createdBy: { select: { fullName: true } },
        targets: { include: { class: { select: { id: true, name: true } } } },
      },
      orderBy: { publishedAt: 'desc' },
      take: 50,
    });

    return ok(circulars);
  } catch (err) {
    return serverError(err, 'Failed to fetch circulars');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(circularSchema, body);
    if (errors) return badRequest(message, errors);

    const circular = await prisma.schoolCircular.create({
      data: {
        title: data.title,
        category: data.category,
        content: data.content,
        targetScope: data.targetScope,
        isPublished: data.isPublished,
        createdById: user.id,
        targets:
          data.targetScope === 'CLASSES' && data.classIds?.length
            ? { create: data.classIds.map((cid) => ({ classId: cid })) }
            : undefined,
      },
      include: { targets: true },
    });

    // Notify targeted parents asynchronously
    if (circular.isPublished) {
      const studentWhere =
        data.targetScope === 'CLASSES' && data.classIds?.length
          ? { classId: { in: data.classIds }, deletedAt: null }
          : { deletedAt: null };
      const parentLinks = await prisma.studentParent.findMany({
        where: { student: studentWhere },
        include: { parent: { select: { userId: true } } },
      });
      const uniqueUserIds = [...new Set(parentLinks.map((l) => l.parent?.userId).filter(Boolean))];
      for (const uid of uniqueUserIds) {
        sendNotification({
          userId: uid,
          type: 'NEW_CIRCULAR',
          title: `Circular: ${circular.title}`,
          message: circular.content.slice(0, 180),
          targetType: 'CIRCULAR',
          targetId: circular.id,
          pushSafeBody: 'New school circular published by Rangers School.',
        }).catch(() => {});
      }
    }

    await logAudit({ userId: user.id, action: 'CIRCULAR_PUBLISHED', module: 'CIRCULARS', recordId: circular.id });
    return created(circular, 'Circular published');
  } catch (err) {
    return serverError(err, 'Failed to create circular');
  }
}
