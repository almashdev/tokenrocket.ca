import type { Block, ViewDoc } from '@almash/kit/native-app/view';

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
/** Only an answer under /v/ (the home page is asked for as /v) is a page document; anything else goes through as it came. */
export const isPage = (p: string) => /^\/v(\/|\?|$)/.test(p);
export function safeDoc(d: unknown): ViewDoc {
  if (!isObj(d) || !Array.isArray(d.blocks)) return { title: '', blocks: [UPDATE] };
  return { ...d, title: typeof d.title === 'string' ? d.title : '', blocks: safe(d.blocks) } as ViewDoc;
}

/** The page's actions stand in the bar's menu, and in the tray of a long pull: never one that leads to the page itself. */
export function withoutSelf(d: ViewDoc, path: string): ViewDoc {
  const here = path.split('#')[0];
  return { ...d, pull: d.pull?.filter((a) => a.to !== here) };
}
