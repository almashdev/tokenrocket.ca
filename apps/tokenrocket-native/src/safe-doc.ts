import type { Act, Block, ViewDoc } from '@almash/kit/native-app/view';

// The server can be newer than the app on somebody's phone. Every page document passes through here first: a block this build
// does not know, or one without the parts it needs, becomes one line that says to update, so a new kind of block never
// closes the app. Pure, so node --test runs it.
const PARTS: Record<string, string[]> = {
  h1: ['text$'], h2: ['text$'], h3: ['text$'], p: ['text$'], quiet: ['text$'], note: ['text$'], code: ['text$'], section: ['title$'], image: ['src$'], button: ['label$'], divider: [], custom: ['key$'],
  badges: ['items'], kv: ['rows'], list: ['items'], form: ['fields', 'submit*'], card: ['blocks'], panel: ['blocks'], chips: ['items'], steps: ['items'], stats: ['items'], faq: ['items'], table: ['head', 'rows'], bars: ['items'],
  rich: ['parts'], bullets: ['items'], qr: ['rows'], map: ['dots'], hero: ['title$'], showcase: ['title*', 'ctas', 'stats'], marquee: ['items'], places: ['markers', 'center*'], timeline: ['items'], footer: ['links']
};
const FIELDS = new Set(['text', 'email', 'number', 'long', 'password', 'code', 'select', 'switch', 'date', 'file']);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** `name$` is a text, `name*` an object, a bare name a list of things that exist. */
const has = (b: Record<string, unknown>, part: string) => part.endsWith('$') ? typeof b[part.slice(0, -1)] === 'string' : part.endsWith('*') ? isObj(b[part.slice(0, -1)]) : Array.isArray(b[part]) && (b[part] as unknown[]).every((x) => x !== null && x !== undefined);
export const UPDATE: Block = { t: 'custom', key: 'update' };

function safe(blocks: unknown[]): Block[] {
  const out: Block[] = [];
  for (const b of blocks) {
    const known = isObj(b) && typeof b.t === 'string' && Object.hasOwn(PARTS, b.t) && PARTS[b.t]!.every((x) => has(b, x))
      && (b.t !== 'form' || (b.fields as unknown[]).every((f) => isObj(f) && FIELDS.has(String(f.kind)) && (f.kind !== 'select' || Array.isArray(f.options))));
    if (!known) { if (out.at(-1) !== UPDATE) out.push(UPDATE); continue; }
    out.push(b.t === 'card' || b.t === 'panel' ? ({ ...b, blocks: safe(b.blocks as unknown[]) } as unknown as Block) : (b as unknown as Block));
  }
  return out;
}
export function safeDoc(d: unknown): ViewDoc {
  if (!isObj(d) || !Array.isArray(d.blocks)) return { title: '', blocks: [UPDATE] };
  return { ...d, title: typeof d.title === 'string' ? d.title : '', blocks: safe(d.blocks) } as ViewDoc;
}

export type More = { id: string; label: string; to?: string; act?: Act };
/** What ViewScreen adds to every page: a search bar you can see (not only by pulling down), and the pull-down tray's actions as
 *  buttons at the end, for everyone who does not know the gesture or uses a screen reader. */
export function withControls(d: ViewDoc, path: string): ViewDoc {
  const here = path.split('#')[0], linked = new Set(d.blocks.flatMap((b) => (b.t === 'button' && b.to ? [b.to] : b.t === 'chips' ? b.items.map((x) => x.to) : [])));
  const more = (d.pull ?? []).filter((a) => !(a.to && (a.to === here || linked.has(a.to))));
  return { ...d, search: false, blocks: [...(d.search ? [{ t: 'custom', key: 'search' } as Block] : []), ...d.blocks, ...(more.length ? [{ t: 'custom', key: 'more', props: { items: more } } as Block] : [])] };
}
