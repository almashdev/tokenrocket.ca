// A hand-off through the phone's browser (connect Search Console): pure helpers, so they run under node --test. The server
// side is src/server/mobile-views/gsc-app.ts in the site; the native part is handoff.ts.

/** The same words as the website's SEO page for each problem. */
export const HANDOFF_PROBLEM: Record<string, string> = {
  state: 'That connection attempt has expired. Press Connect again.', google: 'Google did not finish the connection. Press Connect again.',
  setup: 'The Google app keys are not on the server yet. See the owner steps, then connect.', mismatch: 'That connection was not started on this phone. Press Connect again.',
  none: 'Start the connection on this phone first.'
};
export type HandoffBack = { code: string; state: string } | { problem: string };
/** What came back in https://tokenrocket.ca/app/seo-callback?..., or null when the link is something else. */
export function readHandoff(url: string | null | undefined): HandoffBack | null {
  if (!url) return null;
  const m = /^https:\/\/(?:www\.)?tokenrocket\.ca\/app\/seo-callback\?([^#]*)/.exec(url);
  if (!m) return null;
  const q = new URLSearchParams(m[1]);
  const code = q.get('code'), state = q.get('state'), problem = q.get('problem');
  if (problem) return { problem: Object.hasOwn(HANDOFF_PROBLEM, problem) ? problem : 'state' };
  if (code && state && code.length <= 2000 && /^[\x21-\x7e]+$/.test(code) && /^[A-Za-z0-9_-]{10,64}$/.test(state)) return { code, state };
  return { problem: 'state' };
}
export type Kept = { state: string; keep: Record<string, string>; path: string; finish: string; at: number };
/** A started hand-off is good for 10 minutes, like the server's flow. */
export const HANDOFF_MS = 10 * 60_000;
export function keptFor(raw: string | null, back: { state: string }, now = Date.now()): { ok: true; kept: Kept } | { ok: false; problem: 'none' | 'mismatch' | 'state' } {
  let k: Kept | null = null;
  try { k = raw ? (JSON.parse(raw) as Kept) : null; } catch { k = null; }
  if (!k || typeof k.state !== 'string' || typeof k.at !== 'number' || typeof k.path !== 'string' || typeof k.finish !== 'string' || !k.keep || typeof k.keep !== 'object') return { ok: false, problem: 'none' };
  if (now - k.at > HANDOFF_MS) return { ok: false, problem: 'state' };
  if (k.state !== back.state) return { ok: false, problem: 'mismatch' };
  return { ok: true, kept: k };
}
