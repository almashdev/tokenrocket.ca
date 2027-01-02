import { askedFirst } from '@almash/kit/native-app/row-first';
// The TokenRocket API client (server contract: src/server/mobile.ts in the site, /api/m/v1). Pure TypeScript: no React Native
// import, so it runs under node --test. The token is passed in; storage is session.ts's job.

export const API_VERSION = 1;
export type ApiError = { ok: false; error: string; code: 'auth' | 'not_found' | 'refused' | 'rate' | 'bad_request' | 'update_app' | 'offline' };
export type Answer<T> = { ok: true; data: T } | ApiError;

export interface Check { code: string; severity: 'block' | 'warn'; message: string; fix: string }
export interface Me { id: string; email: string; name: string; terms_ok: boolean; checks: Check[] }
export interface Project { id: string; number: string; project_name: string; status: string; currency: string; open_cents: number; to_answer: number; next: { title: string; due_on: string; status: string } | null }
export interface Invoice { id: string; number: string; label: string; status: string; total_cents: number; paid_cents: number; due_on: string; project_id: string; overdue: boolean }
export interface Home { projects: Project[]; invoices: Invoice[]; proposals: number }
export interface Update { code: string; at: string; vars: Record<string, unknown> }
export interface Meta { version: number; min_build: number; site: string; help: string; privacy: string; terms: string }
export interface NotifyTopic { topic: string; label: string; locked: boolean; email: boolean; push: boolean }
export interface NotifyPrefs { frequency: 'instant' | 'daily' | 'weekly'; quiet_from: number | null; quiet_to: number | null; topics: NotifyTopic[] }

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{ status: number; json: () => Promise<unknown> }>;

export function createApi(base: string, build: number, getToken: () => Promise<string | null>, f: Fetch = fetch as unknown as Fetch) {
  async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Answer<T>> {
    const token = await getToken();
    const headers: Record<string, string> = { accept: 'application/json', 'x-tr-build': String(build) };
    if (token) headers.authorization = `Bearer ${token}`;
    if (body !== undefined) headers['content-type'] = 'application/json';
    try {
      const r = await f(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      const j = (await r.json().catch(() => null)) as Answer<T> | null;
      if (j && typeof j === 'object' && 'ok' in j) return j.ok && method === 'GET' ? { ...j, data: askedFirst(j.data) } : j;
      return { ok: false, code: 'refused', error: 'Something went wrong. Try again.' };
    } catch {
      return { ok: false, code: 'offline', error: 'No connection. Check your signal and try again.' };
    }
  }
  return {
    meta: () => call<Meta>('GET', '/meta'),
    sendLink: (email: string) => call<{ sent: boolean }>('POST', '/auth/link', { email }),
    exchange: (token: string) => call<{ token: string; expires_in_days: number }>('POST', '/auth/exchange', { token }),
    almashStart: () => call<{ url: string; verifier: string }>('POST', '/auth/almash/start', {}),
    almashExchange: (code: string, verifier: string) => call<{ token: string; expires_in_days: number }>('POST', '/auth/almash/exchange', { code, verifier }),
    signOut: () => call<Record<string, never>>('POST', '/auth/sign-out', {}),
    me: () => call<Me>('GET', '/me'),
    home: () => call<Home>('GET', '/home'),
    updates: () => call<{ updates: Update[] }>('GET', '/updates'),
    notifications: () => call<NotifyPrefs>('GET', '/notifications'),
    saveNotifications: (b: { frequency: string; quiet_from: number | null; quiet_to: number | null; email: string[]; push: string[] }) => call<NotifyPrefs>('POST', '/notifications', b),
    termsAck: () => call<Record<string, never>>('POST', '/terms/ack', {}),
    message: (project_id: string, body: string) => call<Record<string, never>>('POST', '/message', { project_id, body }),
    pushRegister: (token: string, platform: 'ios' | 'android', device?: string) => call<Record<string, never>>('POST', '/push', { token, platform, device }),
    pushRemove: (token: string | null) => call<Record<string, never>>('POST', '/push/remove', { token })
  };
}
export type Api = ReturnType<typeof createApi>;

/** The one-time token in a sign-in link (https://tokenrocket.ca/account/verify?t=...), or null. */
export function linkToken(url: string): string | null {
  const m = /^https:\/\/tokenrocket\.ca\/account\/verify\?(?:[^#]*&)?t=([A-Za-z0-9_-]{20,80})(?:&|#|$)/.exec(url) ?? /^tokenrocket:\/\/verify\?(?:[^#]*&)?t=([A-Za-z0-9_-]{20,80})(?:&|#|$)/.exec(url);
  return m?.[1] ?? null;
}
