import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, academicYearSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);
    if (error) return error;

    const years = await prisma.academicYear.findMany({
      orderBy: { startDate: 'desc' },
      include: {
        _count: { select: { classes: true, students: true } },
      },
    });
    return ok(years);
  } catch (err) {
    return serverError(err, 'Failed to fetch academic years');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(academicYearSchema, body);
    if (errors) return badRequest(message, errors);

    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);
    if (endDate <= startDate) {
      return badRequest('End date must be after start date.');
    }

    const year = await prisma.$transaction(async (tx) => {
      if (data.isActive) {
        await tx.academicYear.updateMany({ where: { isActive: true }, data: { isActive: false } });
      }
      return tx.academicYear.create({
        data: {
          name: data.name,
          startDate,
          endDate,
          isActive: Boolean(data.isActive),
          status: data.status || (data.isActive ? 'ACTIVE' : 'UPCOMING'),
        },
      });
    });

    await logAudit({
      userId: user.id,
      action: 'ACADEMIC_YEAR_CREATED',
      module: 'ACADEMICS',
      recordId: year.id,
      details: { name: year.name, isActive: year.isActive },
    });

    return created(year, 'Academic year created successfully');
  } catch (err) {
    return serverError(err, 'Failed to create academic year');
  }
}
