import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, serverError } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const parents = await prisma.parent.findMany({
      where: { deletedAt: null },
      include: {
        user: { select: { email: true, isActive: true } },
        students: { include: { student: { select: { id: true, fullName: true, admissionNumber: true } } } },
      },
      orderBy: { fullName: 'asc' },
    });

    return ok(parents);
  } catch (err) {
    return serverError(err, 'Failed to load parents');
  }
}
