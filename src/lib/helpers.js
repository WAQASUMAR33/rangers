import { NextResponse } from 'next/server';
import prisma from './prisma';

// ============================================================
// STANDARDIZED API RESPONSES
// ============================================================

export function ok(data, meta = undefined, status = 200) {
  const payload = { success: true, data };
  if (meta !== undefined) payload.meta = meta;
  return NextResponse.json(payload, { status });
}

export function created(data, message = 'Created successfully') {
  return NextResponse.json({ success: true, message, data }, { status: 201 });
}

export function badRequest(message = 'Invalid request', errors = undefined) {
  return NextResponse.json({ success: false, message, ...(errors ? { errors } : {}) }, { status: 400 });
}

export function unauthorized(message = 'Authentication required') {
  return NextResponse.json({ success: false, message }, { status: 401 });
}

export function forbidden(message = 'You do not have permission to perform this action') {
  return NextResponse.json({ success: false, message }, { status: 403 });
}

export function notFound(message = 'Resource not found') {
  return NextResponse.json({ success: false, message }, { status: 404 });
}

export function conflict(message = 'Resource already exists') {
  return NextResponse.json({ success: false, message }, { status: 409 });
}

export function serverError(err, fallbackMessage = 'An unexpected server error occurred') {
  if (process.env.NODE_ENV !== 'test') {
    console.error('[API ERROR]', err?.message || err);
  }
  if (err?.code === 'P2002') {
    return conflict('A record with this unique value already exists.');
  }
  if (err?.code === 'P2025') {
    return notFound('Requested record was not found.');
  }
  if (err?.code === 'P2003') {
    return badRequest('Cannot complete operation because related records exist or reference is invalid.');
  }
  return NextResponse.json({ success: false, message: fallbackMessage }, { status: 500 });
}

// ============================================================
// PRECISE FINANCIAL DECIMAL ARITHMETIC (Cents / Paisa integer math)
// ============================================================

export function toPaisa(val) {
  const num = Number(val || 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromPaisa(paisa) {
  return Number((paisa / 100).toFixed(2));
}

export function addMoney(...values) {
  const total = values.reduce((acc, v) => acc + toPaisa(v), 0);
  return fromPaisa(total);
}

export function subMoney(a, b) {
  return fromPaisa(toPaisa(a) - toPaisa(b));
}

export function pctMoney(amount, percentage) {
  const base = toPaisa(amount);
  const pct = Number(percentage || 0);
  return fromPaisa(Math.round((base * pct) / 100));
}

export function clampMoney(val, min = 0) {
  const p = toPaisa(val);
  const minP = toPaisa(min);
  return fromPaisa(Math.max(p, minP));
}

export function formatCurrency(amount, currency = 'PKR') {
  const num = Number(amount || 0);
  return `${currency} ${num.toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// ============================================================
// PAGINATION & QUERY HELPERS
// ============================================================

export function parsePagination(searchParams, defaultLimit = 20, maxLimit = 100) {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(searchParams.get('limit') || String(defaultLimit), 10) || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function getClientIp(request) {
  if (!request) return null;
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    null
  );
}

// ============================================================
// IN-MEMORY RATE LIMITER (Login & Sensitive Endpoints)
// ============================================================

const rateLimitStore = new Map();

export function checkRateLimit(key, maxRequests = 20, windowMs = 60_000) {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1 };
  }
  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0, retryAfterMs: entry.resetAt - now };
  }
  entry.count += 1;
  return { allowed: true, remaining: maxRequests - entry.count };
}

// ============================================================
// AUDIT & ACTIVITY LOGGING
// ============================================================

export async function logAudit({ userId = null, action, module, recordId = null, details = null, ipAddress = null }) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: userId ? Number(userId) : null,
        action,
        module,
        recordId: recordId != null ? String(recordId) : null,
        details: details || undefined,
        ipAddress,
      },
    });
  } catch (err) {
    console.error('[AUDIT LOG ERROR]', err?.message);
  }
}

export async function logActivity({ userId = null, title, description = null, category = 'SYSTEM', metadata = null }) {
  try {
    await prisma.activityLog.create({
      data: {
        userId: userId ? Number(userId) : null,
        title,
        description,
        category,
        metadata: metadata || undefined,
      },
    });
  } catch (err) {
    console.error('[ACTIVITY LOG ERROR]', err?.message);
  }
}

export function toNumber(val, fallback = 0) {
  const num = Number(val ?? fallback);
  return Number.isFinite(num) ? num : fallback;
}

export function parseZodError(error) {
  if (!error?.issues || error.issues.length === 0) return 'Validation failed.';
  return error.issues
    .map((issue) => (issue.path?.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
    .join('; ');
}

export async function getActiveAcademicYear() {
  const active = await prisma.academicYear.findFirst({ where: { isActive: true } });
  if (active) return active;
  return prisma.academicYear.findFirst({ orderBy: { startDate: 'desc' } });
}
