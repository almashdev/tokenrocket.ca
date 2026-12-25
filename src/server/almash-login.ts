import 'server-only';
import { customerLoginRoutes } from '@almash/kit/customer-login';
import { startUrl } from '@almash/kit/native-app/signin';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { SLUG } from '@/lib/schema-marker';
import { newClientToken, startClientSession } from './client-session';
import { ApiRefusal } from './mobile-views/refusal';
import { challengeOf, newVerifier } from './mobile-views/staff-token';

// The one Almash customer login (REQ-036, kit customer-login). The hub proves the email address; only an account that is
// open here gets a session, and signing in never makes one: an account starts with an accepted proposal.
const clientFor = (email: string) => rpc<string | null>('client_for_almash', { p_email: email });
let routes: ReturnType<typeof customerLoginRoutes> | undefined;
export const almash = () => (routes ??= customerLoginRoutes({
  slug: SLUG,
  env: { hubPublicUrl: env.hubPublicUrl, hubInternalUrl: env.hubInternalUrl, hubIssuer: env.hubIssuer, keyId: env.hubKey?.id, keySecret: env.hubKey?.secret },
  jti: { remember: (jti, expires) => rpc<boolean>('sso_jti_remember', { p_jti: jti, p_expires: expires.toISOString() }) },
  hosts: [new URL(env.appUrl).host],
  signInPath: '/account/sign-in',
  openCustomerSession: async ({ email }) => {
    const id = await clientFor(email);
    if (!id) return { ok: false, reason: 'no_account' };
    return (await startClientSession(id)) ? { ok: true, setCookies: [] } : { ok: false, reason: 'closed' };
  }
}));

/** The app keeps the verifier and opens the address in the phone's browser; the answer comes back to /app/account-callback. */
export function appStart(): { url: string; verifier: string } {
  const verifier = newVerifier();
  return { url: startUrl(env.appUrl, challengeOf(verifier), '/account/almash/start'), verifier };
}
export async function appExchange(body: Record<string, unknown>): Promise<{ token: string; expires_in_days: number }> {
  const who = await almash().finishApp(body);
  if (!who) throw new ApiRefusal('refused', 'That sign-in did not finish. Start again.', 400);
  const id = await clientFor(who.email), token = id ? await newClientToken(id) : null;
  if (!token) throw new ApiRefusal('refused', 'There is no client account for that email address yet. Your account opens when you accept a proposal.', 400);
  return { token, expires_in_days: 30 };
}
