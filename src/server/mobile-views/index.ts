import 'server-only';
import type { ActResult, ViewDoc } from './types';
import { ApiRefusal } from '../mobile';
import type { MobileInvestor } from './account-investor';

// One registry for every mobile view. A view file calls `view(...)` once per website route it covers; the app asks
// GET /api/m/v1/v/<path> and POST /api/m/v1/v/<path>?act=<act>. Auth levels: public (no token), client (account token),
// investor (investor token), staff (staff token), admin (staff token of an admin).
export type Auth = 'public' | 'client' | 'investor' | 'staff' | 'admin';
export interface Ctx {
  /** The matched path segments after the leading route, with :name params filled. */
  params: Record<string, string>;
  query: URLSearchParams;
  body: Record<string, unknown>;
  /** Set for client views. */
  client?: string;
  /** Set for staff and admin views. */
  staff?: { id: string; role: string; sid: string };
  /** Set for investor views (the app's investor token, src/server/mobile-views/account-investor.ts). */
  investor?: MobileInvestor;
  ip: string;
  /** Two-letter country from the edge, when known (the website's region block uses it). */
  country?: string | null;
}
export interface ViewDef { route: string; auth: Auth; get: (c: Ctx) => Promise<ViewDoc>; acts?: Record<string, (c: Ctx) => Promise<ActResult>> }

const defs: ViewDef[] = [];
export const view = (d: ViewDef) => { defs.push(d); };
export const allViews = () => defs;

/** Match "/staff/leads/123" against "/staff/leads/:id". Pure; tested. */
export function matchRoute(route: string, path: string): Record<string, string> | null {
  const a = route.split('/').filter(Boolean), b = path.split('/').filter(Boolean);
  const star = a[a.length - 1] === '*';
  if (star ? b.length < a.length - 1 : a.length !== b.length) return null;
  const p: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    const seg = a[i] ?? '', got = b[i] ?? '';
    if (seg === '*') { p.rest = b.slice(i).join('/'); break; }
    if (seg.startsWith(':')) p[seg.slice(1)] = decodeURIComponent(got);
    else if (seg !== got) return null;
  }
  return p;
}
export function find(path: string): { def: ViewDef; params: Record<string, string> } | null {
  // literal routes win over :param routes
  const hits = defs.map((d) => ({ def: d, params: matchRoute(d.route, path) })).filter((h): h is { def: ViewDef; params: Record<string, string> } => !!h.params);
  hits.sort((x, y) => (x.def.route.split('/').filter((s) => s.startsWith(':') || s === '*').length - y.def.route.split('/').filter((s) => s.startsWith(':') || s === '*').length));
  return hits[0] ?? null;
}
export const refuse = (code: ConstructorParameters<typeof ApiRefusal>[0], message: string, status = 400): never => { throw new ApiRefusal(code, message, status); };
