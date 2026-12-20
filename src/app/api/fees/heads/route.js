import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, created, badRequest, serverError, logAudit } from '@/lib/helpers';
import { validateBody, feeHeadSchema } from '@/lib/validation';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const heads = await prisma.feeHead.findMany({ orderBy: { name: 'asc' } });
    return ok(heads);
  } catch (err) {
    return serverError(err, 'Failed to fetch fee heads');
  }
}

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const { data, errors, message } = validateBody(feeHeadSchema, body);
    if (errors) return badRequest(message, errors);

    const head = await prisma.feeHead.create({
      data: {
        name: data.name,
        code: data.code.toUpperCase(),
        description: data.description || null,
        defaultAmount: data.defaultAmount,
        feeType: data.feeType,
        frequency: data.frequency,
        status: data.status || 'ACTIVE',
      },
    });

    await logAudit({ userId: user.id, action: 'FEE_HEAD_CREATED', module: 'FEES', recordId: head.id });
    return created(head, 'Fee head created');
  } catch (err) {
    return serverError(err, 'Failed to create fee head');
  }
}
