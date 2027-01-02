import 'server-only';
import { ApiFailure, APPROVAL_ACTIONS, bridgeFailure, callStepsRoute, createInternalHandler, parseApprovalAction, parseDoorCall, decodeCursor, healthPayload, page, REQUIRED_ACTIONS, LEAD_STATUSES_NOTE, type Route, type RouteContext } from './internal-kit';
import { rpc, DbError } from '@/lib/db/repo';
import type { RpcName } from '@/lib/db/types';
import { APP_VERSION, SCHEMA_MARKER, SLUG } from '@/lib/schema-marker';
import { env } from '@/lib/env';
import { freshSite } from '@/lib/site';
import { hubKeys } from './hub';
import { liveMap } from './live-map';
import { ROLE_FROM_HUB } from './staff-session';

// The hub contract (internal API v1). Every route reads one SQL function; lists page by an opaque cursor.
const offsetOf = (c: RouteContext) => { const o = decodeCursor<{ o: number }>(c.cursor); return o && Number.isInteger(o.o) && o.o >= 0 ? o.o : 0; };
function listRoute(fn: RpcName, args: (c: RouteContext) => Record<string, unknown> = () => ({}), extra: Partial<Route> = {}): Route {
  return { ...extra, async handle(c) {
    const off = offsetOf(c);
    const rows = await rpc<unknown[]>(fn, { ...args(c), p_limit: c.limit + 1, p_offset: off });
    const p = page(rows, c.limit, () => ({ o: off + c.limit }));
    return { data: p.rows, next_cursor: p.next };
  } };
}
const ZERO = { currency: 'USD', gross_cents: 0, refunds_cents: 0, fees_cents: 0, net_cents: 0, payouts_cents: 0, outstanding_cents: 0, orders_count: 0, average_order_cents: 0, by_method: {} };
const dayOk = (d: string | null): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);
const body = (c: RouteContext): Record<string, unknown> => (c.body && typeof c.body === 'object' && !Array.isArray(c.body) ? (c.body as Record<string, unknown>) : {});
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const refuse = (e: unknown): never => { if (e instanceof DbError) throw new ApiFailure(422, 'refused', e.message); throw e; };

const routes: Record<string, Route> = {
  'GET /health': { async handle() {
    const h = await rpc<{ db_schema: number }>('health');
    return { data: healthPayload({ slug: SLUG, version: APP_VERSION, schema: SCHEMA_MARKER, dbSchema: String(h.db_schema).padStart(4, '0') }) };
  } },
  'GET /meta': { async handle() {
    return { data: { biz: SLUG, name: 'TokenRocket', roles: ['admin', 'sales', 'delivery', 'finance'], order_kinds: ['enquiry'], phone_line: false, lead_statuses: LEAD_STATUSES_NOTE,
      order_statuses: ['new', 'reviewing', 'proposal', 'won', 'lost', 'cancelled'], actions: [...REQUIRED_ACTIONS, ...APPROVAL_ACTIONS], metrics: ['new_leads', 'unassigned_leads', 'open_orders', 'open_todos'] } };
  } },
  // the hub's business card: counts and books figures, nothing personal
  'GET /summary': { async handle() { return { data: await rpc('int_summary') }; } },
  // the hub's map of every business: places, pages and levels, no name or address
  'GET /live-map': { actor: true, roles: ['admin', 'sales'], async handle() { return { data: await liveMap.read(null) }; } },
  'GET /changes': { async handle() {
    const [changes, approvals] = await Promise.all([rpc<Record<string, unknown>>('int_changes'), rpc<unknown[]>('internal_approvals')]);
    return { data: { ...changes, approvals } };
  } },
  // the hub's admin bridge (kit internal/bridge.ts): approvals, and this business's own door for the names it lists
  'GET /approvals': { actor: true, async handle() { return { data: await rpc('internal_approvals') }; } },
  'GET /door/catalog': { actor: true, async handle() { return { data: await rpc('hub_catalog') }; } },
  'POST /door': { actor: true, async handle(c) {
    const d = parseDoorCall(c.body);
    if (d.call.endsWith('_do') && !c.idempotencyKey) throw new ApiFailure(400, 'idempotency_key_required', 'Idempotency-Key header is required.');
    try { return { data: await rpc('hub_door', { p_staff: c.actor!.staff_id, p_call: d.call, p_name: d.name, p: d.params, p_request: c.requestId }) }; }
    catch (e) { if (e instanceof DbError) throw bridgeFailure(undefined, e.message); throw e; }
  } },
  'GET /todos': listRoute('int_todos', (c) => ({ p_status: c.url.searchParams.get('status') === 'closed' ? 'closed' : c.url.searchParams.get('status') === 'all' ? 'all' : 'open' })),
  'GET /alerts': listRoute('int_alerts', (c) => ({ p_open: c.url.searchParams.get('open') === '1' })),
  'GET /activity': listRoute('int_activity'),
  // r44 port (0017): a Sales actor reads the leads they claimed and the open pool, never a colleague's
  'GET /leads': listRoute('int_leads_for', (c) => ({ p_status: (LEAD_STATUSES_NOTE as readonly string[]).includes(c.url.searchParams.get('status') ?? '') ? c.url.searchParams.get('status') : null, p_only_owner: c.actor?.role === 'sales' ? c.actor.staff_id : null })),
  'GET /orders': listRoute('int_orders'),
  'GET /staff': listRoute('int_staff'),
  'GET /money/summary': { actor: true, roles: ['admin', 'finance'], async handle(c) {
    if (!dayOk(c.url.searchParams.get('from')) || !dayOk(c.url.searchParams.get('to'))) throw new ApiFailure(400, 'bad_request', 'from and to must be dates.');
    return { data: { ...ZERO, ...(await rpc<Record<string, unknown>>('int_money', { p_from: c.url.searchParams.get('from'), p_to: c.url.searchParams.get('to') })) } };
  } },
  'GET /money/days': { async handle(c) {
    if (!dayOk(c.url.searchParams.get('from')) || !dayOk(c.url.searchParams.get('to'))) throw new ApiFailure(400, 'bad_request', 'from and to must be dates.');
    return { data: await rpc('int_money_days', { p_from: c.url.searchParams.get('from'), p_to: c.url.searchParams.get('to') }) };
  } },
  'GET /customers/changes': listRoute('int_customer_changes', (c) => { const s = c.url.searchParams.get('since'); return { p_since: s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : null }; }),
  'GET /customers/lookup': { async handle(c) {
    const phone = c.url.searchParams.get('phone'), email = c.url.searchParams.get('email'), id = c.url.searchParams.get('id');
    if (id) { if (!/^[0-9a-f-]{36}$/.test(id)) throw new ApiFailure(400, 'bad_request', 'The id is not valid.'); const one = await rpc('int_customer', { p_id: id }); return { data: { found: !!one, biz: SLUG, customers: one ? [one] : [] } }; }
    if (phone && !/^\+[0-9]{8,15}$/.test(phone)) throw new ApiFailure(400, 'bad_request', 'The phone number must be in E.164 form.');
    if (!phone && !email) throw new ApiFailure(400, 'bad_request', 'Give a phone, an email or an id.');
    // TokenRocket does not use the shared phone line: a number finds nothing here (the hub's match on the other businesses is unchanged)
    if (!email) return { data: { found: false, biz: SLUG, customers: [] } };
    return { data: await rpc('int_customer_lookup', { p_phone: null, p_email: email.slice(0, 254) }) };
  } },
  'GET /customers/:id': { actor: true, async handle(c) {
    if (!/^[0-9a-f-]{36}$/.test(c.params.id ?? '')) throw new ApiFailure(404, 'not_found', 'Not found.');
    const one = await rpc('int_customer', { p_id: c.params.id });
    if (!one) throw new ApiFailure(404, 'not_found', 'Not found.');
    return { data: one };
  } },
  // the hub's word on a person: one flat person, active or ended, with the role as the hub names it (the same map as at sign-in)
  'POST /staff/sync': { async handle(c) {
    const b = body(c), people = (Array.isArray(b.staff) ? b.staff : [b]) as Array<Record<string, unknown> | null>;
    if (!people.every((x) => x && UUID.test(String(x.staff_id)) && (x.status === 'active' || x.status === 'ended'))) throw new ApiFailure(400, 'bad_request', 'staff_id and status are required.');
    const role = (r: unknown) => ROLE_FROM_HUB[String(r)] ?? (Object.values(ROLE_FROM_HUB).includes(String(r)) ? String(r) : null);
    const synced = await rpc<number>('staff_sync', { p: { staff: people.map((x) => ({ staff_id: x!.staff_id, status: x!.status, email: x!.email, name: x!.name, role: role(x!.role), mv: Number.isInteger(x!.mv) ? x!.mv : null })) } });
    freshSite();   // a person who left goes off the team list
    return { data: { synced } };
  } },
  'POST /staff/revoke': { async handle(c) {
    const { sid, staff_id, before } = body(c);   // before: a new authenticator, only the sessions from before that moment
    const one = typeof sid === 'string' && sid && sid.length <= 128 ? sid : null, person = typeof staff_id === 'string' && UUID.test(staff_id) ? staff_id : null;
    if (!one && !person) throw new ApiFailure(400, 'bad_request', 'sid or staff_id is required.');
    if (person) await rpc('staff_sessions_end', { p_staff: person, p_before: typeof before === 'string' && Number.isFinite(Date.parse(before)) ? before : null });
    if (one) await rpc('session_revoke', { p_sid: one, p_reason: 'hub' });
    return { data: { revoked: true } };
  } },
  // The hub may still report a missed call, the steps of a call or the line's number (it does so for every business). TokenRocket does not
  // use the shared phone line: all three are acknowledged and ignored, nothing is stored and no lead or to-do is made.
  'POST /calls/missed': { async handle() { return { data: { ignored: true, reason: 'phone_line_not_used' } }; } },
  'POST /calls/steps': callStepsRoute(null),
  'POST /comms/line': { async handle() { return { data: { ignored: true, reason: 'phone_line_not_used' } }; } },
  // the actor is checked before the route runs (401 actor_required), then the idempotency key (400)
  'POST /actions': { actor: true, async handle(c) {
    if (!c.actor) throw new ApiFailure(401, 'actor_required', 'This call needs an actor.');
    if (!c.idempotencyKey || c.idempotencyKey.length > 200) throw new ApiFailure(400, 'idempotency_key_required', 'Idempotency-Key header is required.');
    const b = body(c);
    const ap = parseApprovalAction(b);
    if (ap) {
      try { return { data: await rpc('internal_approval_decide', { p_staff: c.actor.staff_id, p_id: ap.id, p_approve: ap.approve, p_reason: ap.reason, p_request: c.requestId }) }; }
      catch (e) { if (e instanceof DbError) throw bridgeFailure(undefined, e.message); throw e; }
    }
    if (typeof b.action !== 'string' || !(REQUIRED_ACTIONS as readonly string[]).includes(b.action)) throw new ApiFailure(400, 'bad_request', 'That action is not available.');
    try {
      return { data: await rpc('int_action', { p_key: `${c.keyId}:${c.idempotencyKey}`, p_staff: c.actor.staff_id, p_action: b.action,
        p_target: b.target && typeof b.target === 'object' ? b.target : {}, p_params: b.params && typeof b.params === 'object' ? b.params : {} }) };
    } catch (e) { return refuse(e); }
  } }
};

let handler: ((req: Request) => Promise<Response>) | undefined;
export function internalHandler(): (req: Request) => Promise<Response> {
  handler ??= createInternalHandler({ slug: SLUG, schemaMarker: SCHEMA_MARKER, keys: env.internalKeys, hubKeys: hubKeys(), routes });
  return handler;
}
