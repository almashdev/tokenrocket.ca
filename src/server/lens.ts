import 'server-only';
import { createLensIngest, createLensStaff } from '@almash/kit/lens/server';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { LENS_SKIP } from '@/lib/lens-skip';
import { SLUG } from '@/lib/schema-marker';
import { CLIENT_COOKIE } from './client-session';
import { rateKey } from './request';
import { STAFF_COOKIE, currentStaff } from './staff-session';

// Lens (REQ-103, kit 0.41.0): the recorder's route and the staff route. A client, investor or staff cookie means a signed-in
// person: clicks only, no page copy, never watched live. Admin and Sales only, after the second step.
const SIGNED = [STAFF_COOKIE, CLIENT_COOKIE, `__Host-${SLUG}-investor`, `${SLUG}-investor`];
const signedIn = (req: Request) => (req.headers.get('cookie') ?? '').split(/;\s*/).some((c) => SIGNED.some((n) => c.startsWith(`${n}=`)));
const call = <T,>(fn: string, a: Record<string, unknown>) => (rpc as (f: string, x: Record<string, unknown>) => Promise<T>)(fn, a);
export const lensIngest = createLensIngest({ rpc: call, visitor: (req) => rateKey(req.headers), signedIn, skip: LENS_SKIP, allowHeadless: !env.isProd });
export const lensStaff = createLensStaff({
  rpc: call,
  staff: async () => { const s = await currentStaff(); return s && (s.role === 'admin' || s.role === 'sales') ? { id: s.id, aal: s.aal } : null; },
  stale: lensIngest.stale
});
