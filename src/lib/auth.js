import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import prisma from './prisma';

export const SESSION_COOKIE_NAME = 'rangers_session';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET environment variable is missing or too short.');
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password) {
  const rounds = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);
  return bcrypt.hash(password, rounds);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateRandomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export async function createSession({ user, userAgent = null, ipAddress = null }) {
  const ttlHours = parseInt(process.env.SESSION_TTL_HOURS || '24', 10);
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
  const jti = generateRandomToken(16);

  const token = await new SignJWT({
    sub: String(user.id),
    email: user.email,
    role: user.role.name,
    jti,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ttlHours}h`)
    .sign(getJwtSecret());

  const tokenHash = sha256(token);

  await prisma.userSession.create({
    data: {
      userId: user.id,
      tokenHash,
      userAgent: userAgent ? String(userAgent).slice(0, 250) : null,
      ipAddress: ipAddress ? String(ipAddress).slice(0, 60) : null,
      expiresAt,
    },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  return { token, expiresAt };
}

export async function setSessionCookie(token, expiresAt) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function extractTokenFromRequest(request) {
  if (request) {
    const authHeader = request.headers.get('authorization') || request.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    const cookieVal = request.cookies?.get?.(SESSION_COOKIE_NAME)?.value;
    if (cookieVal) return cookieVal;
  }
  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_COOKIE_NAME)?.value || null;
  } catch {
    return null;
  }
}

export async function getAuthUser(request = null) {
  try {
    const token = await extractTokenFromRequest(request);
    if (!token) return null;

    const { payload } = await jwtVerify(token, getJwtSecret());
    const userId = parseInt(payload.sub, 10);
    if (!userId) return null;

    const tokenHash = sha256(token);
    const session = await prisma.userSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
            campus: {
              include: {
                headOffice: {
                  select: { id: true, name: true, code: true },
                },
              },
            },
            teacher: true,
            parent: {
              include: {
                students: {
                  include: {
                    student: {
                      include: {
                        class: true,
                        section: true,
                        category: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      return null;
    }

    const user = session.user;
    if (!user || !user.isActive || user.deletedAt) {
      return null;
    }

    const permissions = user.role.permissions.map((rp) => rp.permission.code);

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      role: user.role.name,
      roleDisplayName: user.role.displayName,
      roleId: user.roleId,
      campusId: user.campusId || null,
      campus: user.campus
        ? {
            id: user.campus.id,
            name: user.campus.name,
            code: user.campus.code,
            campusType: user.campus.campusType,
            city: user.campus.city,
            headOffice: user.campus.headOffice || null,
          }
        : null,
      isHeadOffice:
        user.role.name === 'SUPER_ADMIN' ||
        user.role.name === 'HEAD_OFFICE_ADMIN' ||
        (user.role.name === 'SCHOOL_ADMIN' && !user.campusId),
      permissions,
      teacher: user.teacher || null,
      parent: user.parent || null,
      sessionId: session.id,
      tokenHash,
    };
  } catch {
    return null;
  }
}

export async function revokeSession(request) {
  const token = await extractTokenFromRequest(request);
  if (!token) return;
  const tokenHash = sha256(token);
  await prisma.userSession.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
