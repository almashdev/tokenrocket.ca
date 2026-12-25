import 'server-only';
import { fromOwnPage, verifyTurnstile } from '@almash/kit/security';
import { env } from '@/lib/env';
import { clientIp } from './request';

/** The bot check of the public forms: Cloudflare Turnstile. Until its key is on the server, a send passes when it comes from a browser
 *  on this site's own page, on top of the hidden field and the rate limit: a missing key never closes the forms to clients. */
export async function isPerson(token: unknown, headers: Headers): Promise<boolean> {
  if (!env.turnstileSecret) return !env.isProd || fromOwnPage(headers);
  return verifyTurnstile({ secret: env.turnstileSecret, token: typeof token === 'string' ? token.slice(0, 4000) : null, ip: clientIp(headers) });
}
/** "Save and finish later" is offered before the check box is drawn, so it asks for a browser on our own page. */
export const onOurPage = (headers: Headers): boolean => !env.isProd || fromOwnPage(headers);
export const notAPerson = (): string => (env.turnstileSecret ? 'We could not confirm you are a person. Tick the check box above the button and send again.' : 'We could not confirm you are a person. Reload the page and send again.');
