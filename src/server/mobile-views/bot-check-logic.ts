import { createHash, randomBytes } from 'node:crypto';
import { open, seal } from './staff-token.ts';

// The bot check on the app's enquiry form. The website uses Turnstile, which needs a web page and so cannot run in a native
// app. Instead the phone does a small piece of work for each form it sends: the server hands out a signed question, the app
// finds a number whose SHA-256 with it starts with POW_BITS zero bits (a second or so, done while the person types), and the
// server checks the answer once. A script that sends forms in bulk pays that work for every one, on top of the rate limits.
// Pure (the secret and the clock are passed in), so node --test runs it.
export const POW_BITS = 14;
export const POW_S = 30 * 60;
/** Nobody fills in the form faster than this. */
export const MIN_FILL_S = 2;
interface Question { n: string; b: number; t: number; x: number }
const secs = (now: number) => Math.floor(now / 1000);

export function newQuestion(secret: string, now = Date.now()): { question: string; bits: number } {
  const t = secs(now);
  return { question: seal('pow', { n: randomBytes(16).toString('base64url'), b: POW_BITS, t, x: t + POW_S } satisfies Question, secret), bits: POW_BITS };
}
export function zeroBits(hash: Uint8Array): number {
  let n = 0;
  for (const b of hash) { if (b === 0) { n += 8; continue; } return n + Math.clz32(b) - 24; }
  return n;
}
/** The question's own id when the answer is right (the caller remembers it, so an answer works once), or null. */
export function rightAnswer(question: unknown, answer: unknown, secret: string | undefined, now = Date.now()): string | null {
  if (typeof question !== 'string' || typeof answer !== 'string' || !/^\d{1,12}$/.test(answer)) return null;
  const q = open<Question>('pow', question, secret);
  if (!q || typeof q.n !== 'string' || typeof q.b !== 'number' || typeof q.t !== 'number' || typeof q.x !== 'number') return null;
  if (q.x <= secs(now) || secs(now) - q.t < MIN_FILL_S) return null;
  return zeroBits(createHash('sha256').update(`${question}:${answer}`).digest()) >= q.b ? q.n : null;
}
