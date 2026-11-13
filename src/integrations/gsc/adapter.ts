import 'server-only';
import type { GscConfig } from '@almash/kit/seo';
import { env } from '@/lib/env';

// Google Search Console behind one interface. The kit's sync (seo/gsc-sync.ts) takes a fetch and a token function, so
// the real adapter is Google and the fake one answers the same addresses from fixtures.
export interface GscAdapter {
  mode: 'live' | 'fake';
  /** Where the Admin is sent to connect; null when the Google app keys are not set. */
  consentUrl(state: string): string | null;
  /** The code from Google's screen: the token to keep and the account's address. */
  exchange(code: string): Promise<{ refreshToken: string | null; email: string | null; scopeOk: boolean }>;
  token(refresh: string): Promise<string>;
  fetch: typeof fetch;
}
export const gscConfig = (): GscConfig => ({ keys: env.googleKeys, origin: env.appUrl, callbackUrl: `${env.appUrl}/admin/seo/callback`, inspectRoom: 50 });
export async function pickGsc(): Promise<GscAdapter> {
  return env.dataMode === 'fake' ? (await import('./fake')).fakeGsc(gscConfig()) : (await import('./real')).realGsc(gscConfig());
}
