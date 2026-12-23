import { cookies } from 'next/headers';
import { isHeadOfficeUser } from './permissions';

export const ACTIVE_CAMPUS_COOKIE = 'rangers_active_campus';

/**
 * Resolves the effective campus scope for read queries.
 * - Campus-scoped users (CAMPUS_ADMIN, TEACHER, or SCHOOL_ADMIN with campusId) are ALWAYS locked to their assigned campusId.
 * - Head Office users (SUPER_ADMIN, HEAD_OFFICE_ADMIN, or SCHOOL_ADMIN with campusId=null) can view ALL campuses or filter by a specific campusId.
 */
export async function resolveCampusScope(request, user) {
  const headOffice = isHeadOfficeUser(user);

  if (!headOffice) {
    const lockedId = user?.campusId || user?.teacher?.campusId || null;
    return {
      campusId: lockedId,
      isAllCampuses: false,
      isHeadOffice: false,
      whereCampus: lockedId ? { campusId: lockedId } : {},
    };
  }

  let raw = null;
  if (request) {
    try {
      const { searchParams } = new URL(request.url);
      raw = searchParams.get('campusId');
    } catch {
      // ignore invalid URL
    }
    if (!raw) {
      raw = request.headers.get('x-campus-id');
    }
    if (!raw) {
      raw = request.cookies?.get?.(ACTIVE_CAMPUS_COOKIE)?.value || null;
    }
  }

  if (!raw) {
    try {
      const cookieStore = await cookies();
      raw = cookieStore.get(ACTIVE_CAMPUS_COOKIE)?.value || null;
    } catch {
      raw = null;
    }
  }

  if (!raw || raw === 'ALL' || raw === 'all' || raw === 'null') {
    return {
      campusId: null,
      isAllCampuses: true,
      isHeadOffice: true,
      whereCampus: {},
    };
  }

  const parsed = parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return {
      campusId: null,
      isAllCampuses: true,
      isHeadOffice: true,
      whereCampus: {},
    };
  }

  return {
    campusId: parsed,
    isAllCampuses: false,
    isHeadOffice: true,
    whereCampus: { campusId: parsed },
  };
}

/**
 * Resolves the campusId to stamp on newly created records.
 * Campus-scoped users always stamp their assigned campusId.
 * Head Office users use explicit requestedCampusId, or active campus cookie, or fallbackCampusId.
 */
export async function resolveWriteCampusId(request, user, requestedCampusId = null, fallbackCampusId = null) {
  const headOffice = isHeadOfficeUser(user);
  if (!headOffice) {
    return user?.campusId || user?.teacher?.campusId || fallbackCampusId || null;
  }

  if (requestedCampusId !== null && requestedCampusId !== undefined && requestedCampusId !== '' && requestedCampusId !== 'ALL') {
    const parsed = parseInt(requestedCampusId, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  const scope = await resolveCampusScope(request, user);
  if (scope.campusId) return scope.campusId;

  return fallbackCampusId || null;
}
