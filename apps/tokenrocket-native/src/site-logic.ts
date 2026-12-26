// Pure logic for the public site screens (REQ-094): no React Native import, so node --test runs it.
import type { Block, Field } from '@almash/kit/native-app/view';
import type { ChatUi } from '@almash/kit/chat/use-chat-ui';

/** The home document is a run of sections; each starts with a `badges` block (its tag). Section 0 is the hero, the last holds the form. */
export function splitSections(blocks: Block[]): { sections: Block[][]; form: Extract<Block, { t: 'form' }> | null } {
  const sections: Block[][] = [];
  let form: Extract<Block, { t: 'form' }> | null = null;
  for (const b of blocks) {
    if (b.t === 'form') form = b;
    if (b.t === 'badges' || !sections.length) sections.push([]);
    sections[sections.length - 1]!.push(b);
  }
  return { sections, form };
}

/** The headline's red tail, as on the website ("Launch Your Crypto Project" then "Into Orbit" in red). */
const TAILS: Record<string, string> = {
  'Launch Your Crypto Project Into Orbit': 'Into Orbit', 'Everything You Need To Launch & Scale': 'Launch & Scale', 'Web3 Marketing Services To Launch & Scale': 'Launch & Scale', 'Four Steps. One Trajectory.': 'One Trajectory.',
  'Proven Execution. Real Outcomes.': 'Real Outcomes.', 'Built for the Crypto-Native World': 'Crypto-Native World', 'Ready to Launch Properly?': 'Launch Properly?'
};
export function splitHead(text: string): [string, string] {
  const tail = TAILS[text];
  return tail && text.endsWith(tail) ? [text.slice(0, text.length - tail.length), tail] : [text, ''];
}

/** "2k+" as the number to count to, its unit and the rest ("k", "+"). Anything else is shown as it is. */
export function parseCount(v: string): { n: number; after: string } | null {
  const m = /^(\d+)(.*)$/.exec(v);
  return m ? { n: Number(m[1]), after: m[2] ?? '' } : null;
}
/** The website's count-up: 60 steps, whole numbers, ends on the exact value. */
export function countAt(n: number, step: number, steps = 60): number { return step >= steps ? n : Math.floor((n / steps) * step); }

/** The section in view: the last one whose top is above the middle of the screen (the site's observer uses a 50 percent threshold). */
export function sectionAt(scrollY: number, height: number, tops: number[]): number {
  let at = 0;
  tops.forEach((t, i) => { if (t <= scrollY + height * 0.5) at = i; });
  return at;
}

/** Where each rocket part sits for a section: 0 on the pad, 1 flown away (the site's timeline: nose, upper body, lower body, fins, engine and flame). */
export interface Parts { nose: number; upper: number; lower: number; finL: number; finR: number; engine: number; flame: number; flameY: number; flameX: number }
const FLAME: Array<[number, number]> = [[1, 1], [1.3, 1], [1.7, 1.1], [2.1, 1.25], [2.6, 1.4], [2.5, 1.6]];
export function partsFor(section: number): Parts {
  const s = Math.max(0, Math.min(5, Math.floor(section)));
  const [y, x] = FLAME[s]!;
  return { nose: s >= 1 ? 1 : 0, upper: s >= 2 ? 1 : 0, lower: s >= 3 ? 1 : 0, finL: s >= 4 ? 1 : 0, finR: s >= 4 ? 1 : 0, engine: s >= 5 ? 1 : 0, flame: s >= 5 ? 1 : 0, flameY: y, flameX: x };
}
export const LAUNCH = ['Strategy', 'Community', 'Launch', 'Orbit'];
export const starCount = (section: number): number => 50 + section * 30;
export const skyColour = (section: number): string => (section > 3 ? '#0a1628' : '#060918'); // style-allow: the sky behind the rocket
export const glow = (section: number): number => 0.08 + section * 0.07;

/** A star pool: the same positions every time for a seed, so stars do not jump when more appear. */
export function starPool(n: number, seed = 7): Array<{ x: number; y: number; size: number; group: number }> {
  let s = seed;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  return Array.from({ length: n }, (_, i) => ({ x: rnd() * 100, y: rnd() * 100, size: rnd() * 2 + 1, group: i % 3 }));
}

/** A random id in the shape of a UUID, kept in the Keychain or Keystore as this install's id. */
export function newId(rnd: () => number = Math.random): string {
  const h = (n: number) => Array.from({ length: n }, () => Math.floor(rnd() * 16).toString(16)).join('');
  return `${h(8)}-${h(4)}-4${h(3)}-${'89ab'[Math.floor(rnd() * 4)]}${h(3)}-${h(12)}`;
}
export const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s);

/** What the enquiry form still needs, in the website's words. */
const WORDS: Record<string, string> = { name: 'your name', email: 'your email address', project_name: 'the project name', stage: 'the project stage', budget_band: 'the budget range' };
export function stillNeeded(fields: Field[], v: Record<string, unknown>): string[] {
  return fields.filter((f) => 'required' in f && f.required && !String(v[f.id] ?? '').trim()).map((f) => WORDS[f.id] ?? f.label.toLowerCase());
}

// ---- live chat (the website's widget, same calls) ---------------------------------------------------------------------------
export type Msg = { id: number; sender: 'visitor' | 'ai' | 'staff' | 'system'; body: string; staff?: string | null; ui?: ChatUi | null };
export type Poll = { ok: boolean; error?: string; status?: string; staff_typing?: boolean; has_contact?: boolean; agent?: string | null; token?: string; messages?: Msg[]; choices?: string[]; greeting?: string | null; liked?: string[]; passed?: string[] };
export interface ChatState { token: string | null; msgs: Msg[]; last: number; status: string; agent: string | null; typing: boolean; hasContact: boolean }
export const chatStart: ChatState = { token: null, msgs: [], last: 0, status: 'ai', agent: null, typing: false, hasContact: false };
/** Folds one answer into the chat: new messages only, a lost conversation (not_found) starts over. */
export function mergePoll(s: ChatState, p: Poll): ChatState {
  if (!p.ok) return p.error === 'not_found' ? { ...chatStart } : s;
  const fresh = (p.messages ?? []).filter((m) => m.id > s.last);
  return { ...s, status: p.status ?? s.status, agent: p.agent ?? null, typing: Boolean(p.staff_typing), hasContact: p.has_contact ?? s.hasContact,
    last: fresh.length ? Math.max(...fresh.map((m) => m.id)) : s.last, msgs: fresh.length ? [...s.msgs.filter((m) => m.id > 0), ...fresh] : s.msgs };
}
export const chatToken = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);
