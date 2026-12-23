import { NextResponse } from 'next/server';
import { getAuthUser } from './auth';
import prisma from './prisma';

export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  HEAD_OFFICE_ADMIN: 'HEAD_OFFICE_ADMIN',
  CAMPUS_ADMIN: 'CAMPUS_ADMIN',
  SCHOOL_ADMIN: 'SCHOOL_ADMIN',
  TEACHER: 'TEACHER',
  PARENT: 'PARENT',
};

export const HEAD_OFFICE_ROLES = [ROLES.SUPER_ADMIN, ROLES.HEAD_OFFICE_ADMIN];
export const ADMIN_ROLES = [ROLES.SUPER_ADMIN, ROLES.HEAD_OFFICE_ADMIN, ROLES.CAMPUS_ADMIN, ROLES.SCHOOL_ADMIN];

export function isAdmin(user) {
  return Boolean(user && ADMIN_ROLES.includes(user.role));
}

export function isHeadOfficeUser(user) {
  if (!user) return false;
  if (HEAD_OFFICE_ROLES.includes(user.role)) return true;
  if (user.role === ROLES.SCHOOL_ADMIN && !user.campusId) return true;
  return false;
}

export async function requireAuth(request, options = {}) {
  const user = await getAuthUser(request);
  if (!user) {
    return {
      user: null,
      error: NextResponse.json(
        { success: false, message: 'Authentication required. Please log in.' },
        { status: 401 }
      ),
    };
  }

  if (options.roles && options.roles.length > 0 && !options.roles.includes(user.role)) {
    return {
      user: null,
      error: NextResponse.json(
        { success: false, message: 'Access denied. Insufficient role privileges.' },
        { status: 403 }
      ),
    };
  }

  if (options.permission && !isAdmin(user) && !user.permissions.includes(options.permission)) {
    return {
      user: null,
      error: NextResponse.json(
        { success: false, message: `Access denied. Missing permission: ${options.permission}` },
        { status: 403 }
      ),
    };
  }

  return { user, error: null };
}

/**
 * Verifies that a TEACHER has access to the given classId/sectionId (or is an Admin).
 */
export async function verifyTeacherClassAccess(user, classId, sectionId = null) {
  if (isAdmin(user)) return true;
  if (user.role !== ROLES.TEACHER || !user.teacher) return false;

  const where = {
    teacherId: user.teacher.id,
    classId: Number(classId),
  };
  if (sectionId) {
    where.sectionId = Number(sectionId);
  }

  const assignment = await prisma.teacherAssignment.findFirst({ where });
  if (assignment) return true;

  // Also check if classTeacher of that section
  if (sectionId) {
    const sec = await prisma.section.findFirst({
      where: { id: Number(sectionId), classTeacherId: user.teacher.id },
    });
    if (sec) return true;
  }

  return false;
}

/**
 * Returns list of student IDs linked to a PARENT user.
 */
export async function getParentChildIds(user) {
  if (!user || user.role !== ROLES.PARENT || !user.parent) return [];
  const links = await prisma.studentParent.findMany({
    where: { parentId: user.parent.id },
    select: { studentId: true },
  });
  return links.map((l) => l.studentId);
}

/**
 * Verifies a PARENT user is linked to the given studentId (Admins always allowed).
 */
export async function verifyParentChildAccess(user, studentId) {
  if (isAdmin(user)) return true;
  if (user.role !== ROLES.PARENT || !user.parent) return false;
  const link = await prisma.studentParent.findUnique({
    where: {
      studentId_parentId: {
        studentId: Number(studentId),
        parentId: user.parent.id,
      },
    },
  });
  return Boolean(link);
}
