import type { Block, Item, ViewDoc } from '@almash/kit/native-app/view';

// Search inside a long staff or account list, in one place: the page is read as usual, then only the rows and cards that hold
// the words stay. Page furniture (tabs, figures, notes) stays too. Pure, so node --test runs it.
const itemText = (x: Item): string => [x.title, x.detail, x.trailing, x.badge?.text].filter(Boolean).join(' ');
function textOf(b: Block): string {
  switch (b.t) {
    case 'h1': case 'h2': case 'h3': case 'p': case 'quiet': case 'note': return b.text;
    case 'badges': return b.items.map((x) => x.text).join(' ');
    case 'kv': return b.rows.map((r) => r.join(' ')).join(' ');
    case 'list': return b.items.map(itemText).join(' ');
    case 'card': case 'panel': return b.blocks.map(textOf).join(' ');
    default: return '';
  }
}
export function findInDoc(doc: ViewDoc, term: string | null | undefined): ViewDoc {
  const words = (term ?? '').trim().toLowerCase().slice(0, 80).split(/\s+/).filter(Boolean);
  if (!words.length) return { ...doc, search: true };
  const hit = (s: string) => { const t = s.toLowerCase(); return words.every((w) => t.includes(w)); };
  let found = 0;
  const keep = (b: Block): Block | null => {
    if (b.t === 'list') {
      const items = b.items.filter((x) => hit(itemText(x)));
      found += items.length;
      return items.length ? { ...b, items } : null;
    }
    if (b.t !== 'card') return b;
    if (b.blocks.some((x) => x.t === 'list' && x.items.length)) {   // a section holding lists: its matching rows
      const inner = b.blocks.map(keep).filter((x): x is Block => !!x);
      return inner.some((x) => x.t === 'list' || x.t === 'card') ? { ...b, blocks: inner } : null;
    }
    if (!hit(textOf(b))) return null;
    found += 1;
    return b;
  };
  const blocks = doc.blocks.map(keep).filter((x): x is Block => !!x);
  const said: Block = { t: 'quiet', text: found ? `Showing what matches "${words.join(' ')}".` : `Nothing here matches "${words.join(' ')}". Try fewer words, or clear the search.` };
  return { ...doc, search: true, blocks: [said, ...blocks] };
}
