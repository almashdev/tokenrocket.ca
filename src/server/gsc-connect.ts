import 'server-only';
import { pickGsc } from '@/integrations/gsc/adapter';
import { DbError, rpc } from '@/lib/db/repo';

// The last step of connecting Search Console, for the website's callback and the app's hand-off alike: trade Google's code for
// the lasting permission, check Search Console stayed ticked, and put the token straight into the database vault. The token
// is never logged, returned or put in a URL. Answers null when connected, or the words to show.
export async function gscFinish(staff: string, code: string): Promise<string | null> {
  if (!code) return 'Google did not finish the connection. Press Connect again.';
  try {
    const g = await pickGsc();
    const r = await g.exchange(code);
    if (!r.scopeOk) return 'Search Console was not ticked on Google\'s screen. Connect again and leave it ticked.';
    if (g.mode === 'live' && !r.refreshToken) return 'Google sent no lasting permission. Remove this site under your Google account\'s third-party access, then connect again.';
    await rpc('gsc_connect', { p_staff: staff, p_email: r.email ?? '', p_token: r.refreshToken });
    return null;
  } catch (e) { return e instanceof DbError ? e.message : 'Google refused the connection. Try again in a minute.'; }
}
