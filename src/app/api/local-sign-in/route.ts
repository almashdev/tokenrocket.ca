import { acceptedStep } from '@almash/kit/auth';
import { seal, setCookieHeader, type StaffSession } from '@almash/kit/sso';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { SLUG } from '@/lib/schema-marker';
import { checkPassword, openTotp, sealTotp } from '@/server/local-admin';
import { rateKey } from '@/server/request';
import { LOCAL_FN } from '@/server/staff-session';

// Break-glass (hub spec 6.6): the local admin signs in with a password and a one-time code, only while it is switched
// on. Five tries per fifteen minutes per address, twenty an hour in all; each code once; every attempt is in the audit log; a one hour session.
export const dynamic = 'force-dynamic';
const back = (why: string) => new Response(null, { status: 303, headers: { location: `/sign-in/local?problem=${why}`, 'cache-control': 'no-store' } });
export async function POST(req: Request): Promise<Response> {
  const secret = env.sessionSecret;
  if (!secret) return back('setup');
  // five tries per fifteen minutes per address, and twenty an hour across every address (so many addresses cannot share
  // the guessing); a limit that cannot be checked refuses
  const okRate = async (key: string, max: number, window: string) => (await rpc<boolean>('rate_check', { p_key: key, p_max: max, p_window: window }).catch(() => false)) === true;
  if (!(await okRate(`local:${await rateKey(req.headers)}`, 5, '15 minutes')) || !(await okRate('local:all', 20, '1 hour'))) return back('rate');
  const form = await req.formData().catch(() => null);
  const password = String(form?.get('password') ?? ''), code = String(form?.get('code') ?? '').replace(/\s/g, '');
  const la = await rpc<{ enabled: boolean; password_hash: string | null; totp_secret: string | null }>('local_admin_read');
  if (!la.enabled) return back('off');
  const sid = `local-${crypto.randomUUID()}`;
  // a secret that cannot be read (SESSION_SECRET changed) lets nobody in; the log says why and holds no value
  const opened = await openTotp(la.totp_secret!, secret).catch((e: unknown) => { console.error(`break-glass: the authenticator secret cannot be read, run scripts/local-admin.ts on again: ${e instanceof Error ? e.message : 'error'}`); return null; });
  if (!opened) { await rpc('local_admin_attempt', { p_ok: false, p_sid: sid }); return back('setup'); }
  const step = /^\d{6}$/.test(code) ? acceptedStep(opened.totp, code) : null;
  // a right code is used once: the database keeps the last accepted time step and refuses it, or an older one, again
  const ok = checkPassword(password, la.password_hash) && step !== null && (await rpc<boolean>('local_admin_step', { p_step: step }));
  const id = await rpc<string | null>('local_admin_attempt', { p_ok: ok, p_sid: sid });
  if (!ok || !id) return back('wrong');
  // a value stored in the clear before 0157 is written back encrypted; the sign-in does not wait on it
  if (opened.clear) await sealTotp(opened.totp, secret).then((v) => rpc('local_admin_seal', { p_old: la.totp_secret, p_new: v })).catch((e: unknown) => console.error(`break-glass: the authenticator secret was not encrypted: ${e instanceof Error ? e.name : 'error'}`));
  const nowS = Math.floor(Date.now() / 1000);
  const session: StaffSession = { sid, staff_id: id, role: 'admin', functions: [LOCAL_FN], aal: 'aal2', sfa: nowS, mv: 0, checked_at: nowS, exp: nowS + 3600 };
  return new Response(null, { status: 303, headers: { location: '/staff', 'set-cookie': setCookieHeader(SLUG, await seal(session, secret), 3600), 'cache-control': 'no-store' } });
}
