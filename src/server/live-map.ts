import 'server-only';
import { createLiveMapRoute, type LiveMapRpc } from '@almash/kit/live-map/server';
import { visitSeen } from '@almash/kit/live-map/beacon';
import { pageField, type Beacon } from '@almash/kit/track';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { ApiRefusal } from './mobile-views/refusal';
import { mobileStaff } from './mobile-views/staff-auth';
import { currentStaff, STAFF_COOKIE } from './staff-session';

// The Live map (REQ-112, kit live-map): the staff route, the hub's signed route and the visits that feed it. Admin and
// Sales, after the second step; app.live_map checks both again.
const call: LiveMapRpc = (fn, a) => (rpc as (f: string, x: Record<string, unknown>) => Promise<never>)(fn, a);
export const liveMap = createLiveMapRoute({ rpc: call, staff: currentStaff, roles: ['sales'] });

/** The same answers for the phone app, by its token (which is only given after the second step). `not_found` takes the visitors off
 *  the phone's screen when the person may no longer see them. */
const appMap = createLiveMapRoute({ rpc: call, staff: async (req) => { const s = await mobileStaff(req); return s ? { ...s, aal: 'aal2' } : null; }, roles: ['sales'] });
export async function liveMapForApp(req: Request): Promise<unknown> {
  const r = await appMap.GET(req), body = (await r.json()) as { error?: string };
  if (r.ok) return body;
  throw new ApiRefusal(r.status === 401 ? 'auth' : r.status === 403 ? 'not_found' : 'refused', body.error ?? 'The map could not be read.', r.status);
}

/** Pages one person opens by a private link: never on the map. */
const SKIP = /^\/(my-request|unsubscribe|proposal|pay|review|approve|r|sign)(\/|$)/i;
/** What a cleaned batch (or a heartbeat) says about the visit. The browser's own visitor id is the key, the one an enquiry
 *  carries too, so a lead finds its visit. Someone signed in as staff is not a visitor. */
export async function visitFrom(headers: Headers, b: Pick<Beacon, 'sid' | 'vid' | 'ref' | 'utm' | 'end'> & { events?: Beacon['events']; path?: string }): Promise<void> {
  const staff = (headers.get('cookie') ?? '').includes(`${STAFF_COOKIE}=`);
  const pages = (b.events ?? []).filter((e) => e.k === 'page_view' && e.path);
  const say = (event: 'page' | 'beat' | 'end', path?: string) => visitSeen(call, { headers, event, path, session: b.sid, visitor: b.vid, referrer: pageField(b.ref && `https://${b.ref}`), utm: b.utm, staff },
    { skip: SKIP, host: new URL(env.appUrl).hostname, allowHeadless: !env.isProd });
  for (const p of pages.slice(-3)) await say('page', p.path);
  if (b.end) await say('end', '/');
  else if (!pages.length) await say('beat', b.path ?? b.events?.at(-1)?.path);
}
