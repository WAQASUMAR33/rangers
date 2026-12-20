import prisma from '@/lib/prisma';
import { requireAuth, ROLES, ADMIN_ROLES } from '@/lib/permissions';
import { ok, serverError } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: [ROLES.PARENT, ...ADMIN_ROLES] });
    if (error) return error;

    if (user.role === ROLES.PARENT && user.parent) {
      const links = await prisma.studentParent.findMany({
        where: { parentId: user.parent.id },
        include: {
          student: {
            include: {
              class: true,
              section: true,
              category: true,
              academicYear: true,
            },
          },
        },
      });
      return ok(links.map((l) => ({ ...l.student, relationship: l.relationship })));
    }

    // Fallback for admin previewing parent portal
    const students = await prisma.student.findMany({
      where: { deletedAt: null },
      include: { class: true, section: true, category: true, academicYear: true },
      take: 10,
    });
    return ok(students);
  } catch (err) {
    return serverError(err, 'Failed to fetch linked children');
  }
}
