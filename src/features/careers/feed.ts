// The careers page shows only this business's open roles, read from the central Almash role feed. No applicant data
// lives here: every Apply button opens the central application with the role selected. Pay is never shown or stored.
export interface Role { id: string; title: string; location: string; type: string; summary: string }
const text = (v: unknown, n: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');

/** Reads whatever shape the feed sends and keeps only short plain text for roles tagged for this business. */
export function parseRoles(raw: unknown, business = 'tokenrocket'): Role[] {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' && Array.isArray((raw as { roles?: unknown }).roles) ? (raw as { roles: unknown[] }).roles : [];
  const out: Role[] = [];
  for (const r of list.slice(0, 50)) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const id = text(o.id ?? o.slug, 80), title = text(o.title, 120);
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !title) continue;
    const tagged = o.business === business || (Array.isArray(o.businesses) && o.businesses.includes(business));
    if ((o.business !== undefined || o.businesses !== undefined) && !tagged) continue;
    if (o.open === false || o.status === 'closed') continue;
    out.push({ id, title, location: text(o.location, 80) || 'Remote', type: text(o.type ?? o.employment_type, 40), summary: text(o.summary, 400) });
  }
  return out;
}
export const applyLink = (base: string, roleId: string, business = 'tokenrocket'): string => `${base}${base.includes('?') ? '&' : '?'}role=${encodeURIComponent(roleId)}&business=${business}`;
