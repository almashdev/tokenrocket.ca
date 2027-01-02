import type { Block, ViewDoc } from '@almash/kit/native-app/view';

// An account as its owner sees it, for an Admin in the app (0165). Pure: takes the page the client or the investor gets and takes out every way
// to change something, so a page added to the account later is read only here too.
export const VIEW_BASE = '/admin/view-as';
const OFF = 'switched off while you view this account';
export interface Viewed { view: string; kind: 'client' | 'investor'; name: string; email: string; until: string }

/** A link of the account, inside the view. A private link that signs, pays or answers has no place here: null. */
export function viewLink(to: string | undefined, v: Viewed): string | null {
  const root = v.kind === 'investor' ? '/investor' : '/account';
  if (!to) return null;
  if (to === root || to.startsWith(`${root}/`) || to.startsWith(`${root}?`) || to.startsWith(`${root}#`)) return `${VIEW_BASE}/${v.view}${to.slice(root.length)}`;
  return /^\/(proposal|pay|approve|review|my-request|sign|account|investor)(\/|$|\?)/.test(to) ? null : to;
}
const off = (label: string): Block => ({ t: 'quiet', text: `${label}: ${OFF}.` });
/** Only these actions stay: a file of the client's own, and a document of the investor's library. */
const READS = ['file', 'open'];
export function readOnly(blocks: Block[], v: Viewed): Block[] {
  return blocks.map((b): Block => {
    if (b.t === 'card' || b.t === 'panel') {
      const inner = readOnly(b.blocks, v);
      if (b.t === 'panel') return { ...b, blocks: inner };
      const { to, ...rest } = b, l = viewLink(to, v);
      return { ...rest, blocks: inner, ...(l ? { to: l } : {}) };
    }
    if (b.t === 'form') return off(b.submit.label);
    if (b.t === 'button') {
      if (b.act) return READS.includes(b.act.act) ? b : off(b.label);
      const l = viewLink(b.to, v);
      return l ? { ...b, to: l } : off(b.label);
    }
    if (b.t === 'list') return { ...b, items: b.items.map(({ to, ...i }) => { const l = viewLink(to, v); return l ? { ...i, to: l } : i; }) };
    if (b.t === 'chips') return { ...b, items: b.items.flatMap((i) => { const l = viewLink(i.to, v); return l ? [{ ...i, to: l }] : []; }) };
    if (b.t === 'rich') return { ...b, parts: b.parts.map(({ to, ...p }) => { const l = viewLink(to, v); return l ? { ...p, to: l } : p; }) };
    return b;
  });
}
export const PAGES: Record<Viewed['kind'], Array<[string, string]>> = {
  client: [['', 'Overview'], ['/updates', 'Updates'], ['/rewards', 'Rewards'], ['/notifications', 'Notifications'], ['/profile', 'Profile']],
  investor: [['', 'Overview'], ['/documents', 'Documents'], ['/updates', 'Updates']]
};
/** The page with the bar on top: whose account it is, until when, Stop, and the account's own pages. */
export function viewedDoc(d: ViewDoc, v: Viewed, at: string, clock: string): ViewDoc {
  const base = `${VIEW_BASE}/${v.view}`;
  return { title: d.title, path: `${base}${at}`, blocks: [
    { t: 'panel', tone: 'warn', title: `Viewing as ${v.name}`, blocks: [{ t: 'quiet', text: `${v.email}. You can look, not change. Ends at ${clock}.` }, { t: 'button', label: 'Stop', kind: 'primary', act: { act: 'stop', label: 'Stop' } }] },
    { t: 'chips', items: PAGES[v.kind].map(([p, label]) => ({ label, to: `${base}${p}`, on: p === at })) },
    ...readOnly(d.blocks, v)
  ] };
}
export interface NotifyPrefs { topics: Array<{ topic: string; label: string; locked: boolean; email: boolean; push: boolean }>; quiet_from: number | null; quiet_to: number | null; frequency: string }
const often: Record<string, string> = { instant: 'As it happens', daily: 'One email a day', weekly: 'One email a week' };
const hour = (h: number | null) => (h === null ? '' : `${String(h).padStart(2, '0')}:00`);
export const notifyDoc = (p: NotifyPrefs): ViewDoc => ({ title: 'Notifications', blocks: [
  { t: 'kv', rows: p.topics.map((t): [string, string] => [t.label, t.locked ? 'always sent' : [t.email ? 'email' : '', t.push ? 'app' : ''].filter(Boolean).join(' and ') || 'off']) },
  { t: 'kv', rows: [['How often', often[p.frequency] ?? p.frequency], ['Quiet hours', p.quiet_from === null || p.quiet_to === null ? 'none' : `${hour(p.quiet_from)} to ${hour(p.quiet_to)}`]] }
] });
