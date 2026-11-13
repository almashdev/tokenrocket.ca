import 'server-only';
import { addressKey } from '@almash/kit/security';
import { env } from '@/lib/env';

/** The caller's address as the proxy in front reports it (Cloudflare, then Caddy). Never stored; only its salted daily hash is. */
export function clientIp(h: Headers): string | null {
  return h.get('cf-connecting-ip') ?? h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
}
export async function rateKey(h: Headers): Promise<string> {
  return (await addressKey(clientIp(h) ?? 'unknown', env.rateSalt)) ?? 'unknown';
}
export const countryOf = (h: Headers): string | null => { const c = h.get('cf-ipcountry'); return c && /^[A-Za-z]{2}$/.test(c) && c.toUpperCase() !== 'XX' ? c.toUpperCase() : null; };
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
