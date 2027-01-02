import { hkdfSync, scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { decryptField, encryptField, type FieldKeys } from '@almash/kit/security';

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

// The authenticator secret is stored as `v1.<nonce>.<ciphertext>` (the kit's AES-256-GCM field). Its key is made from SESSION_SECRET for
// this one purpose, so a copy of the database alone does not give the second factor. A new SESSION_SECRET makes the stored value
// unreadable: run scripts/local-admin.ts on again after changing it.
function totpKeys(secret: string | undefined): FieldKeys {
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET is missing or shorter than 32 characters');
  return { current: 1, keys: { 1: Buffer.from(hkdfSync('sha256', secret, '', 'tokenrocket:local-admin:totp:v1', 32)).toString('base64') } };
}
/** A value from before 0158: the secret itself, in base32. */
const isClear = (stored: string): boolean => /^[A-Z2-7]{16,}=*$/.test(stored);
export const sealTotp = async (totp: string, secret: string | undefined): Promise<string> => encryptField(totp, totpKeys(secret));
/** The authenticator secret and whether it is still stored in the clear. Throws when it cannot be read; the message names no value. */
export async function openTotp(stored: string, secret: string | undefined): Promise<{ totp: string; clear: boolean }> {
  if (isClear(stored)) return { totp: stored, clear: true };
  return { totp: await decryptField(stored, totpKeys(secret)), clear: false };
}
