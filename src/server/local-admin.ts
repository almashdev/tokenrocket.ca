import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

// Break-glass password hashing (scrypt). The hash lives in app.local_admin; the password itself is never stored.
export function hashPassword(password: string, salt = randomBytes(16).toString('base64url')): string {
  return `scrypt$${salt}$${scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('base64url')}`;
}
export function checkPassword(password: string, stored: string | null | undefined): boolean {
  const [kind, salt, hash] = (stored ?? '').split('$');
  if (kind !== 'scrypt' || !salt || !hash || password.length < 1 || password.length > 256) return false;
  const want = Buffer.from(hash, 'base64url'), got = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return want.length === got.length && timingSafeEqual(want, got);
}
