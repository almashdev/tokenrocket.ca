// Staff sign-in in the app: pure helpers (no React Native import, so they run under node --test). Server side:
// src/server/mobile-views/staff-signin.ts in the site.

/** The same words as the website's /sign-in page for each problem, plus the app's own two. */
export const PROBLEM: Record<string, string> = {
  state: 'The sign-in took too long or was opened in another tab. Start again.', hub: 'The sign-in service did not answer. Try again shortly.',
  two_step: 'Two-step sign-in is required. Turn it on at the Almash hub, then sign in again.', role: 'Your account has no role here. Ask an Admin to add you.',
  assertion: 'The sign-in could not be confirmed. Start again.', setup: 'Sign-in is not set up on this server yet.',
  mismatch: 'That sign-in was not started on this phone. Start again.', none: 'Start the sign-in on this phone first.'
};

export type Callback = { code: string; state: string } | { problem: string };
/** What came back in https://tokenrocket.ca/app/staff-callback?... (universal link / App Link), or the old tokenrocket://staff-callback?... (accepted for one release), or null when the link is something else. */
export function readCallback(url: string | null | undefined): Callback | null {
  if (!url) return null;
  const m = /^(?:https:\/\/(?:www\.)?tokenrocket\.ca\/app\/staff-callback|tokenrocket:\/\/\/?staff-callback)\?([^#]*)/.exec(url);
  if (!m) return null;
  const q = new URLSearchParams(m[1]);
  const code = q.get('code'), state = q.get('state'), problem = q.get('problem');
  if (problem) return { problem: Object.hasOwn(PROBLEM, problem) ? problem : 'assertion' };
  if (code && state && /^[A-Za-z0-9_.-]{20,600}$/.test(code) && /^[A-Za-z0-9_-]{10,64}$/.test(state)) return { code, state };
  return { problem: 'assertion' };
}

export type Pending = { verifier: string; state: string; at: number };
/** A started sign-in is good for 10 minutes, like the server's flow. */
export const PENDING_MS = 10 * 60_000;
export function pendingFor(raw: string | null, cb: { state: string }, now = Date.now()): { ok: true; verifier: string } | { ok: false; problem: 'none' | 'mismatch' | 'state' } {
  let p: Pending | null = null;
  try { p = raw ? (JSON.parse(raw) as Pending) : null; } catch { p = null; }
  if (!p || typeof p.verifier !== 'string' || typeof p.state !== 'string' || typeof p.at !== 'number') return { ok: false, problem: 'none' };
  if (now - p.at > PENDING_MS) return { ok: false, problem: 'state' };
  if (p.state !== cb.state) return { ok: false, problem: 'mismatch' };
  return { ok: true, verifier: p.verifier };
}

/** Staff views ask for Face ID, fingerprint or the phone's passcode again after the app was away this long. */
export const RELOCK_MS = 60_000;
export const needsUnlock = (unlockedAt: number | null, awayAt: number | null, now = Date.now()) =>
  unlockedAt === null || (awayAt !== null && now - awayAt > RELOCK_MS);

/** Called when the person signed in or out, so the app can ask GET /session again and show the right portals. */
const listeners = new Set<() => void>();
export const onSessionChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const sessionChanged = () => { for (const fn of listeners) fn(); };
