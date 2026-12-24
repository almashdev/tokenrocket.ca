// The last pass over every page the app gets (REQ-094): rules that hold for all pages live here once, so a builder cannot
// forget them. Pure, so node --test runs it.
//   1. A list of plain lines that open nothing is a bullet list: rows cut a long line after two, bullets show it all.
//   2. Staff pages show stored dates (2026-12-24, 2026-12) in words. Form values keep the stored form.
//   3. Joined texts never end up with "..", ".," or a ": " at the start.
import type { Block, Field, Item, ViewDoc } from '@almash/kit/native-app/view';
import { longDate } from '../../lib/dates.ts';

const DAY = /(?<![\w/=-])(20\d\d-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))(?![\w/-]|\.\d)/g;
const month = (s: string) => longDate(`${s}-15`).replace(' 15,', '');
export const dateWords = (s: string): string => (/^20\d\d-(0[1-9]|1[0-2])$/.test(s) ? month(s) : s.replace(DAY, (d) => longDate(d)));
export const joins = (s: string): string => s.replace(/(?<!\.)\.\.(?=\s|$)/g, '.').replace(/(?<!\b(?:[ap]\.m|Inc|Ltd|Corp|Co))\.,/g, ',').replace(/^: /, '');

export function tidyDoc(d: ViewDoc, o: { dates?: boolean } = {}): ViewDoc {
  const words = (s: string) => (o.dates ? dateWords(s) : s), made = (s: string) => joins(words(s));
  const item = (x: Item): Item => ({ ...x, title: words(x.title), ...(x.detail ? { detail: made(x.detail) } : {}), ...(x.trailing ? { trailing: words(x.trailing) } : {}) });
  const field = (f: Field): Field => (f.kind === 'select' ? { ...f, options: f.options.map((x) => ({ ...x, label: words(x.label) })) } : f);
  const block = (b: Block): Block => {
    switch (b.t) {
      case 'h1': case 'h2': case 'h3': case 'p': case 'quiet': case 'note': return { ...b, text: words(b.text) };
      case 'kv': return { ...b, rows: b.rows.map(([k, v]): [string, string] => [k, words(v)]) };
      case 'stats': return { ...b, items: b.items.map((x) => ({ ...x, label: words(x.label), value: words(x.value) })) };
      case 'card': case 'panel': return { ...b, blocks: b.blocks.map(block) };
      case 'form': return { ...b, fields: b.fields.map(field) };
      case 'list':
        if (b.items.length && b.items.every((x) => !x.to && !x.detail && !x.trailing && !x.badge)) {
          const bullets: Block = { t: 'bullets', items: b.items.map((x) => words(x.title)) };
          return b.title ? { t: 'panel', title: b.title, blocks: [bullets] } : bullets;
        }
        return { ...b, items: b.items.map(item) };
      default: return b;
    }
  };
  return { ...d, title: words(d.title), blocks: d.blocks.map(block) };
}
