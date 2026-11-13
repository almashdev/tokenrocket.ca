import { createHmac, timingSafeEqual } from 'node:crypto';

// The one-click unsubscribe link: the address and an HMAC of it. No table, nothing to guess.
const mac = (email: string, secret: string) => createHmac('sha256', secret).update(`unsubscribe|${email.trim().toLowerCase()}`).digest('base64url');
export function unsubscribeUrl(appUrl: string, email: string, secret: string): string {
  return `${appUrl}/api/unsubscribe?e=${encodeURIComponent(Buffer.from(email.trim().toLowerCase()).toString('base64url'))}&t=${mac(email, secret)}`;
}
export function readUnsubscribe(e: string | null, t: string | null, secret: string | undefined): string | null {
  if (!e || !t || !secret || e.length > 400) return null;
  let email: string;
  try { email = Buffer.from(e, 'base64url').toString('utf8'); } catch { return null; }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  const want = Buffer.from(mac(email, secret)), got = Buffer.from(t);
  return want.length === got.length && timingSafeEqual(want, got) ? email : null;
}
