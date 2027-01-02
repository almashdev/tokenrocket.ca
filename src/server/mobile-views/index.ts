import 'server-only';
import { createRegistry, matchRoute, type ViewDef as KitViewDef } from '@almash/kit/native-app/view-registry';
import { ApiRefusal } from './refusal';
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
  /** Set while an Admin views the account of a client or an investor (view-as.ts). */
  view?: { view: string; staff: string };
  /** Set for staff and admin views. */
  staff?: { id: string; role: string; sid: string };
  /** Set for investor views (the app's investor token, src/server/mobile-views/account-investor.ts). */
  investor?: MobileInvestor;
  ip: string;
  /** The key the device made for a file or a save it sends in the background (kit uploads), or null. */
  key?: string | null;
  /** Two-letter country from the edge, when known (the website's region block uses it). */
  country?: string | null;
}
export type ViewDef = KitViewDef<Ctx, Auth>;

// The registry, route matching and literal-before-:param order are the kit's (view-registry.ts).
const registry = createRegistry<Ctx, Auth>();
export const view = registry.view;
export const allViews = registry.all;
export const find = registry.find;
export { matchRoute };
export const refuse = (code: ConstructorParameters<typeof ApiRefusal>[0], message: string, status = 400): never => { throw new ApiRefusal(code, message, status); };
