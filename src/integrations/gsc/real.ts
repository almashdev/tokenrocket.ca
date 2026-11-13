import 'server-only';
import { gscAccessToken, gscConsentUrl, gscExchange, type GscConfig } from '@almash/kit/seo';
import type { GscAdapter } from './adapter';

export function realGsc(c: GscConfig): GscAdapter {
  return { mode: 'live', consentUrl: (state) => gscConsentUrl(c, state), exchange: (code) => gscExchange(c, code), token: (refresh) => gscAccessToken(c, refresh), fetch };
}
