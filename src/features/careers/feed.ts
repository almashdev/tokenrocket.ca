// The careers feed contract (fixed 2026-11-13, the same for every Almash business): the hub at almash.ca owns all roles
// and applications. This site reads GET <host>/api/careers/roles?business=tokenrocket, which answers
// { roles: [{ id, title, business, type, location, summary, apply_url }], updated_at }, keeps it ten minutes, and sends
// every Apply button to the role's apply_url on the hub. No applicant data and no pay figure lives here.
export interface Role { id: string; title: string; location: string; type: string; summary: string; applyUrl: string }
export const BUSINESS = 'tokenrocket';
export const CENTRAL_CAREERS = 'https://almash.ca/careers';
export const FEED_TTL_MS = 10 * 60_000;
const DEFAULT_HOST = 'https://almash.ca';
const text = (v: unknown, n: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');

/** The feed address: the hub by default; CAREERS_FEED_URL overrides the host (an https origin, or http on localhost for tests). */
export function feedUrl(override?: string): string {
  let host = DEFAULT_HOST;
  if (override) { try { const u = new URL(override); if (u.protocol === 'https:' || (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(u.hostname))) host = u.origin; } catch { /* keep the hub */ } }
  return `${host}/api/careers/roles?business=${BUSINESS}`;
}
/** An apply address is used only when it is https on the hub (or on the overriding feed host); anything else falls back to the central page. */
export function safeApplyUrl(v: unknown, feedHost = DEFAULT_HOST): string {
  if (typeof v !== 'string') return CENTRAL_CAREERS;
  try { const u = new URL(v); const ok = (u.protocol === 'https:' && /(^|\.)almash\.ca$/.test(u.hostname)) || u.origin === feedHost; return ok ? u.toString() : CENTRAL_CAREERS; } catch { return CENTRAL_CAREERS; }
}
/** The contract's roles for this business as short plain text. Any other shape gives null (the page then links to the central page). */
export function parseRoles(raw: unknown, feedHost = DEFAULT_HOST): Role[] | null {
  const list = raw && typeof raw === 'object' ? (raw as { roles?: unknown }).roles : null;
  if (!Array.isArray(list)) return null;
  const out: Role[] = [];
  for (const r of list.slice(0, 50)) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const id = text(o.id, 80), title = text(o.title, 120);
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !title || o.business !== BUSINESS) continue;
    out.push({ id, title, location: text(o.location, 80), type: text(o.type, 40), summary: text(o.summary, 400), applyUrl: safeApplyUrl(o.apply_url, feedHost) });
  }
  return out;
}
