import { getAuthUser } from '@/lib/auth';
import { ok, unauthorized } from '@/lib/helpers';

export async function GET(request) {
  const user = await getAuthUser(request);
  if (!user) {
    return unauthorized('Not authenticated');
  }
  const { tokenHash, ...safeUser } = user;
  return ok(safeUser);
}
