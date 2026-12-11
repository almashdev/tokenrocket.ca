import { randomBytes } from 'node:crypto';
import { challengeOf, newVerifier, open, sameText, seal } from './staff-token.ts';

// The app's Search Console hand-off flow (REQ-094), signed like the staff sign-in flow but under its own label, so neither
// can be read as the other. Pure: the secret and the clock are passed in, so it runs under node --test.
//   f        : made by the act gsc_connect for the Admin behind the app's token; rides through the browser; lives 10 minutes.
//   verifier : kept by the app (Keychain or Keystore), never in a URL. Google's code is worthless without it.
export const GSC_FLOW_S = 600;
export interface GscFlow { c: string; n: string; i: string; x: number }
const UUID = /^[0-9a-f-]{36}$/;

export function sealGscFlow(staff: string, secret: string, now = Date.now()): { f: string; state: string; verifier: string } {
  const verifier = newVerifier(), state = randomBytes(16).toString('base64url');
  return { f: seal('gsc', { c: challengeOf(verifier), n: state, i: staff, x: Math.floor(now / 1000) + GSC_FLOW_S } satisfies GscFlow, secret), state, verifier };
}
export function openGscFlow(value: string | null | undefined, secret: string | undefined, now = Date.now()): GscFlow | null {
  const f = open<GscFlow>('gsc', value, secret);
  return f && typeof f.c === 'string' && typeof f.n === 'string' && typeof f.i === 'string' && UUID.test(f.i) && typeof f.x === 'number' && f.x > Math.floor(now / 1000) ? f : null;
}
/** The finish step's checks: a fresh flow for this Admin, and the verifier that belongs to it. */
export function gscFlowFor(value: string, verifier: string, staff: string, secret: string | undefined, now = Date.now()): GscFlow | null {
  const f = openGscFlow(value, secret, now);
  return f && f.i === staff && verifier.length > 20 && sameText(challengeOf(verifier), f.c) ? f : null;
}
