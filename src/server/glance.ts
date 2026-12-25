import 'server-only';
import { runLive, type GlanceView, type LivePhone, type LiveResult } from '@almash/kit/glance';
import { pushSender } from '@almash/kit/push';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { needsFor, type Desk, type Waiting } from '@/features/portal/needs';
import { mobileInvestor } from './mobile-views/account-investor';
import { mobileDoor, mobileStaff } from './mobile-views/staff-auth';
import { clientView, investorView, LOOK, MIN_APP, safe, staffView, type ClientFacts } from './mobile-views/glance-build';
import { clientOfToken, openClient } from './client-session';

// The widget and the Lock Screen card of the phone app (REQ-044, almash REQ-120). The phone says who it is with its own sign-in,
// never in the body; what leaves here went through the phrase check of glance-build.ts.
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
function checked(v: GlanceView, who: string): GlanceView {
  const s = safe(v);
  if (s.refused.length) console.warn(`glance: left out for ${who.split(':')[0]}: ${s.refused.join('; ')}`);
  return s.view;
}
const clientNow = async (id: string) => clientView(await rpc<ClientFacts | null>('client_glance', { p_client: id }), Date.now());

/** Who the request's sign-in is, and what to show them. Null: nobody is signed in. */
async function person(req: Request): Promise<{ who: string; session?: string | null; view: () => Promise<GlanceView> } | null> {
  const token = /^Bearer ([\x21-\x7e]{40,600})$/.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) return null;
  const client = await clientOfToken(token);
  if (client && (await rpc('client_me', { p_client: client }))) return { who: `client:${client}`, session: openClient(token), view: () => clientNow(client) };
  const st = await mobileStaff(req);
  if (st) {
    const read = <T,>(name: string, p = {}) => mobileDoor<T>(st, 'staff_read', name, p);
    return { who: `staff:${st.id}`, view: async () => {
      const [waiting, tasks, live, money] = await Promise.all([read<Waiting>('unanswered'), read<{ rows: Array<{ priority: number; due?: string | null }> }>('todos', { limit: 200 }), read<{ milestones_late: number }>('live'),
        st.role === 'admin' || st.role === 'finance' ? read<Desk>('money') : null]);
      return staffView(st.role, needsFor(st.role, { today: today(), waiting, tasks: tasks.rows, late_milestones: live.milestones_late, money }), Date.now());
    } };
  }
  const iv = await mobileInvestor(req);
  return iv ? { who: `investor:${iv.session}`, view: async () => investorView(Date.now()) } : null;
}
const text = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : null);

/** POST /glance/phone: the phone reports itself and gets its view. `out` when nobody is signed in: the phone is forgotten. */
export async function glancePhone(req: Request, b: Record<string, unknown>): Promise<{ out: true } | { view: GlanceView; showing: string | null; seen: string[] }> {
  const p = await person(req), token = text(b.token, 4096);
  if (!p) { if (token) await rpc('glance_phone_drop', { p_who: null, p_token: token }); return { out: true }; }
  const kept = token ? await rpc<{ showing: string | null; seen: string[] }>('client_glance_phone', { p: { who: p.who, token, platform: text(b.platform, 10), app: text(b.app, 40), start: text(b.start, 600), draws: b.draws !== false }, p_session: p.session ?? null }) : { showing: null, seen: [] };
  return { view: checked(await p.view(), p.who), ...kept };
}
/** POST /glance/card: the card runs on the phone, or it is gone. */
export async function glanceCard(req: Request, b: Record<string, unknown>): Promise<Record<string, unknown>> {
  const p = await person(req);
  if (!p) return { ok: false };
  return rpc('glance_card_put', { p: { who: p.who, token: text(b.token, 4096), key: text(b.key, 100), activity: text(b.activity, 80), live: text(b.live, 600), over: text(b.over, 10) } });
}

/** Every minute: starts, changes and ends the card of a client whose app is closed. Without the Firebase key, production waits. */
export async function glanceJob() {
  const sender = pushSender(env.fcmServiceAccount, { name: 'TokenRocket', color: '#EF4444' }, { fake: !env.isProd });
  if (!sender) return { waiting: true };
  return runLive({
    due: (n) => rpc<LivePhone[]>('client_glance_due', { p_limit: n }),
    // only a client has something in progress. A phone whose sign-in is over comes as nobody: its card is taken away
    view: async (who) => { const [kind, id] = who.split(':'); return kind === 'client' && id ? checked(await clientNow(id), who) : { at: new Date().toISOString(), board: null, live: [] }; },
    send: sender.sendLive,
    done: (r: LiveResult[]) => rpc('glance_result', { p: r })
  }, { look: LOOK, minApp: MIN_APP });
}
