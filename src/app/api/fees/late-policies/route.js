import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const policies = await prisma.lateFeePolicy.findMany({ orderBy: { isDefault: 'desc' } });
    return ok(policies);
  } catch (err) {
    return serverError(err, 'Failed to load late fee policies');
  }
}

export async function POST(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    if (!body.name) return badRequest('Policy name is required');

    const policy = await prisma.lateFeePolicy.create({
      data: {
        name: body.name.trim(),
        graceDays: Number(body.graceDays || 0),
        fineType: body.fineType || 'FIXED',
        fineValue: Number(body.fineValue || 0),
        maxLateFee: body.maxLateFee ? Number(body.maxLateFee) : null,
        isDefault: Boolean(body.isDefault),
        status: 'ACTIVE',
      },
    });
    return created(policy, 'Late fee policy created');
  } catch (err) {
    return serverError(err, 'Failed to create late fee policy');
  }
}
