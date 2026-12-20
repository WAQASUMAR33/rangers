import prisma from '@/lib/prisma';
import { requireAuth, ADMIN_ROLES } from '@/lib/permissions';
import { ok, badRequest, serverError, logAudit } from '@/lib/helpers';

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);
    if (error) return error;

    const settings = await prisma.schoolSetting.findMany({ orderBy: [{ group: 'asc' }, { key: 'asc' }] });
    return ok(settings);
  } catch (err) {
    return serverError(err, 'Failed to load settings');
  }
}

export async function PUT(request) {
  try {
    const { user, error } = await requireAuth(request, { roles: ADMIN_ROLES });
    if (error) return error;

    const body = await request.json();
    const updates = body.settings;
    if (!Array.isArray(updates) || updates.length === 0) {
      return badRequest('settings array is required');
    }

    await prisma.$transaction(
      updates.map((s) =>
        prisma.schoolSetting.upsert({
          where: { key: s.key },
          update: { value: String(s.value ?? '') },
          create: { key: s.key, value: String(s.value ?? ''), group: s.group || 'GENERAL' },
        })
      )
    );

    await logAudit({
      userId: user.id,
      action: 'SETTINGS_UPDATED',
      module: 'SETTINGS',
      details: { keys: updates.map((u) => u.key) },
    });

    const refreshed = await prisma.schoolSetting.findMany({ orderBy: [{ group: 'asc' }, { key: 'asc' }] });
    return ok(refreshed);
  } catch (err) {
    return serverError(err, 'Failed to update settings');
  }
}
