import { needsUnlock } from './staff-signin.ts';

// One record of when this phone was last unlocked and when the app was left, shared by the client's own app lock (Settings) and
// the staff lock, so nobody is asked twice. The Face ID sheet itself makes the app inactive for a moment: that is under the
// minute, so it never asks again in a circle.
const at = { unlocked: null as number | null, away: null as number | null };
export const unlocked = (now = Date.now()) => { at.unlocked = now; at.away = null; };
export const left = (now = Date.now()) => { at.away ??= now; };
/** Back in the app: true when it is time to ask again; a short absence is forgotten. */
export function due(now = Date.now()): boolean {
  if (needsUnlock(at.unlocked, at.away, now)) return true;
  at.away = null;
  return false;
}

// Two columns show two staff pages at once, and each has its own gate: they share one question, because the phone refuses a second
// one while the first is on screen, and one answer opens or keeps shut every gate.
export type Answer = 'open' | 'nolock' | 'failed';
let asking: Promise<Answer> | null = null;
const gates = new Set<(a: Answer) => void>();
export const onAnswer = (fn: (a: Answer) => void) => { gates.add(fn); return () => { gates.delete(fn); }; };
export function askOnce(question: () => Promise<Answer>): Promise<Answer> {
  asking ??= question().catch((): Answer => 'failed').then((a) => { asking = null; for (const fn of gates) fn(a); return a; });
  return asking;
}
