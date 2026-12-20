import { revokeSession, clearSessionCookie, getAuthUser } from '@/lib/auth';
import { ok, serverError, logAudit, getClientIp } from '@/lib/helpers';

export async function POST(request) {
  try {
    const user = await getAuthUser(request);
    await revokeSession(request);
    await clearSessionCookie();
    if (user) {
      await logAudit({
        userId: user.id,
        action: 'USER_LOGOUT',
        module: 'AUTH',
        recordId: user.id,
        ipAddress: getClientIp(request),
      });
    }
    return ok({ loggedOut: true });
  } catch (err) {
    return serverError(err, 'Logout failed');
  }
}
