import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { resolveWriteCampusId } from '@/lib/campus';
import { ok, serverError } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const requestedCampusId = searchParams.get('campusId');

    let campusId = await resolveWriteCampusId(request, user, requestedCampusId);
    let campus = null;

    if (campusId) {
      campus = await prisma.campus.findFirst({
        where: { id: campusId, deletedAt: null },
        select: { id: true, code: true, name: true },
      });
    }

    if (!campus) {
      campus = await prisma.campus.findFirst({
        where: { deletedAt: null, status: 'ACTIVE' },
        orderBy: [{ isHeadOffice: 'desc' }, { id: 'asc' }],
        select: { id: true, code: true, name: true },
      });
      campusId = campus?.id || null;
    }

    const year = new Date().getFullYear();
    const prefix = campus ? `${campus.code}-${year}-` : `ADM-${year}-`;

    const [campusCount, matchingLatest] = await Promise.all([
      prisma.student.count({
        where: campusId ? { campusId } : {},
      }),
      prisma.student.findMany({
        where: { admissionNumber: { startsWith: prefix } },
        select: { admissionNumber: true },
      }),
    ]);

    let maxSeq = campusCount;
    for (const row of matchingLatest) {
      const suffix = row.admissionNumber.slice(prefix.length);
      const parsed = parseInt(suffix, 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }

    const nextNumber = `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;

    return ok({
      admissionNumber: nextNumber,
      campusId: campus?.id || null,
      campusCode: campus?.code || 'ADM',
      campusName: campus?.name || null,
      sequence: maxSeq + 1,
    });
  } catch (err) {
    return serverError(err, 'Failed to generate campus admission number');
  }
}
