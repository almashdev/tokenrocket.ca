// What the phone app shows outside the app (REQ-044, almash REQ-120): the Home and Lock Screen widget and the Lock Screen card of a
// payment in progress. Pure: the words are made here from numbers, dates and ids. A Lock Screen is public, so every text is one of
// the phrases below with a reference, a count or a day in it: no name, amount, wallet address, coin, phone or email has a way in.
import { safeGlance, sayer, timeWords, type Board, type BoardChoice, type BoardRow, type GlanceColours, type GlanceLook, type GlanceView, type Live, type Vocab } from '@almash/kit/glance';
import type { Need } from '@/features/portal/needs';

const STAFF = ['client message waits for an answer', 'client messages wait for an answer', 'lead waits for a first reply', 'leads wait for a first reply', 'task is urgent or due', 'tasks are urgent or due',
  'refund to decide', 'refunds to decide', 'approved refund to send', 'approved refunds to send', 'transfer matches no invoice', 'transfers match no invoice', 'invoice is overdue', 'invoices are overdue',
  'milestone is past its date', 'milestones are past their date'];
export const VOCAB: Vocab = {
  items: STAFF,
  phrases: {
    client: 'Your projects', staff: 'Today', investor: 'Investor room',
    confirming: 'Confirming', payment: 'Payment {ref}', confirmingNow: 'Payment confirming', network: 'Invoice {ref}, on the network now',
    held: 'Rate held', send: 'Send your payment', until: 'Rate held for invoice {ref}', ended: 'Rate ended',
    pay: 'Pay invoice {ref}', due: 'Due', late: 'Late', answer: 'Approve the work', project: 'Project {ref}', sign: 'Sign to start', proposal: 'Read your proposal', open: 'Open until',
    waits: 'thing waits for you', wait: 'things wait for you', next: 'Next milestone', clear: 'All clear', nothing: 'Nothing waits for you',
    start: 'Start', begin: 'Tell us about your project', docs: 'Documents and updates', ready: 'Open', count: '{n} {item}', lateCount: '{n} late',
    replies: 'Waiting replies', tasks: 'Tasks', money: 'Money', milestones: 'Milestones', invoices: 'Invoices', dates: 'Next milestone'
  }
};
const say = sayer(VOCAB);
const T = timeWords('America/Toronto');
/** A date without a time is that day in Toronto. */
const day = (d: string, now: number) => T.day(d.length === 10 ? `${d}T17:00:00Z` : d, now);
const bare = (href: string) => href.split('?')[0]!;

export interface ClientFacts {
  paying: Array<{ id: string; invoice: string; project_id: string; seen_at: string | null; expires_at: string }>;
  invoices: Array<{ number: string; project_id: string; due_on: string; late: boolean }>;
  answers: Array<{ number: string; project_id: string }>;
  to_sign: Array<{ number: string }>;
  proposals: Array<{ number: string; expires_at: string }>;
  next: { due_on: string; project_id: string; number: string } | null;
  projects: number;
}
const project = (id: string) => `/account/projects/${id}`;

function lead(value: string, label: string, icon: Board['lead']['icon'], tone: Board['lead']['tone'], path: string, until: string | null = null): Board['lead'] { return { value, label, icon, tone, until, path }; }
const chip = (n: number): Pick<Board, 'chip'> => (n > 0 ? { chip: { text: say('lateCount', { n: Math.min(n, 999) }), tone: 'bad' } } : {});
const waiting = (n: number) => say(n === 1 ? 'waits' : 'wait');

/** A client: the payment in progress first, then what waits for them, then the next date. */
export function clientView(f: ClientFacts | null, now: number): GlanceView {
  const at = new Date(now).toISOString();
  if (!f) return { at, board: null, live: [] };
  const bills = f.invoices.map((x): BoardRow => ({ title: say('pay', { ref: x.number }), note: say(x.late ? 'late' : 'due'), time: day(x.due_on, now), icon: 'chain', tone: x.late ? 'bad' : 'warn', path: project(x.project_id) }));
  const behind = f.invoices.filter((x) => x.late).length;
  const rows: BoardRow[] = [
    ...f.to_sign.map((x): BoardRow => ({ title: say('sign'), note: say('project', { ref: x.number }), time: '', icon: 'key', tone: 'warn', path: '/account' })),
    ...bills,
    ...f.answers.map((x): BoardRow => ({ title: say('answer'), note: say('project', { ref: x.number }), time: '', icon: 'done', tone: 'brand', path: project(x.project_id) })),
    ...f.proposals.map((x): BoardRow => ({ title: say('proposal'), note: say('open'), time: day(x.expires_at, now), icon: 'job', tone: 'brand', path: '/account' }))
  ];
  const p = f.paying[0];
  const first = p?.seen_at ? lead(say('confirming'), say('payment', { ref: p.invoice }), 'chain', 'good', project(p.project_id))
    : p ? lead(say('held'), say('payment', { ref: p.invoice }), 'clock', 'warn', project(p.project_id), p.expires_at)
      : rows.length ? lead(String(rows.length), waiting(rows.length), 'alert', rows.some((r) => r.tone === 'bad') ? 'bad' : 'warn', '/account')
        : f.next ? lead(day(f.next.due_on, now), say('next'), 'calendar', 'brand', project(f.next.project_id))
          : f.projects ? lead(say('clear'), say('nothing'), 'done', 'good', '/account')
            : lead(say('start'), say('begin'), 'job', 'brand', '/contact');
  // what a client may pick for a widget instead (iPhone: hold it, Edit Widget): only with a project there is something to choose
  const milestone = f.next ? lead(day(f.next.due_on, now), say('next'), 'calendar', 'brand', project(f.next.project_id)) : lead(say('clear'), say('nothing'), 'done', 'good', '/account');
  const more: BoardChoice[] = f.projects ? [
    { name: say('invoices'), board: { title: say('invoices'), path: '/account', rows: bills, nothing: say('nothing'), ...chip(behind),
      lead: bills.length ? lead(String(bills.length), waiting(bills.length), 'chain', behind ? 'bad' : 'warn', '/account') : lead(say('clear'), say('nothing'), 'done', 'good', '/account') } },
    { name: say('dates'), board: { title: say('dates'), path: '/account', rows: f.next ? [{ title: say('project', { ref: f.next.number }), note: say('next'), time: day(f.next.due_on, now), icon: 'calendar', tone: 'brand', path: project(f.next.project_id) }] : [], nothing: say('nothing'), lead: milestone } }
  ] : [];
  const live = f.paying.map((x): Live => ({
    kind: 'payment', id: x.id, icon: 'chain', path: project(x.project_id), staleAt: null,
    ...(x.seen_at ? { title: say('confirmingNow'), step: say('network', { ref: x.invoice }), short: say('confirming'), startsAt: x.seen_at, endsAt: null }
      : { title: say('send'), step: say('until', { ref: x.invoice }), short: say('ended'), startsAt: null, endsAt: x.expires_at })
  }));
  return { at, board: { title: say('client'), path: '/account', lead: first, rows, nothing: say('nothing'), ...chip(behind) }, more, live };
}

/** A staff member: the same list Today starts with, as counts. A widget may show one part of it: only the parts of this role. */
export function staffView(role: string, needs: Need[], now: number): GlanceView {
  const board = (title: string, path: string, list: Need[]): Board => {
    const n = list.reduce((t, x) => t + x.count, 0), behind = list.reduce((t, x) => t + (x.behind ?? 0), 0);
    const rows = list.map((x): BoardRow => ({ title: say('count', { n: x.count, item: x.label }), note: x.late ? say('late') : '', time: '', icon: x.late ? 'alert' : 'job', tone: x.late ? 'bad' : 'brand', path: bare(x.href) }));
    return { title, path, rows, nothing: say('nothing'), ...chip(behind),
      lead: n ? lead(String(n), waiting(n), 'alert', behind ? 'bad' : 'warn', path) : lead(say('clear'), say('nothing'), 'done', 'good', path) };
  };
  const part = (name: string, path: string, ...pages: string[]): BoardChoice => ({ name: say(name), board: board(say(name), path, needs.filter((x) => pages.includes(bare(x.href)))) });
  const more = [part('replies', '/staff/unanswered', '/staff/unanswered'), part('tasks', '/staff/tasks', '/staff/tasks'),
    ...(role === 'admin' || role === 'finance' ? [part('money', '/staff/money', '/staff/approvals', '/staff/payments')] : []),
    ...(role === 'finance' ? [] : [part('milestones', '/staff/projects', '/staff/projects')])];
  return { at: new Date(now).toISOString(), live: [], board: board(say('staff'), '/staff', needs), more };
}
export const investorView = (now: number): GlanceView => ({ at: new Date(now).toISOString(), live: [],
  board: { title: say('investor'), path: '/investor', rows: [], nothing: '', lead: lead(say('ready'), say('docs'), 'job', 'brand', '/investor') } });

export const safe = (v: GlanceView) => safeGlance(v, VOCAB);

/** The colours of the card the server starts: the app's own (apps/tokenrocket-native/src/theme.ts; a test keeps them the same). */
const colours: GlanceColours = { bg: '#0A0C10', card: '#14161B', text: '#FAFAFA', dim: '#B4B5B7', brand: '#E52626', good: '#4ADE80', warn: '#FFD23F', bad: '#FF6B6B' };
export const LOOK: GlanceLook = { name: 'TokenRocket', scheme: 'tokenrocket', symbol: 'paperplane.fill', light: colours, dark: colours };
/** The first app version that can draw a card. */
export const MIN_APP = '1.1.0';
