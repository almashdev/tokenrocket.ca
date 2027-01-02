// Pure text helpers for the site views (REQ-094): the site stores legal texts, notes and the client guide as Markdown or
// safe HTML; the app draws blocks, so both are turned into blocks here. No import, so node --test can run it.
import type { Block } from '@almash/kit/native-app/view';

const ENT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ', '&rsquo;': "'", '&lsquo;': "'", '&ldquo;': '"', '&rdquo;': '"' };
/** Tags and entities off a line of HTML. */
export const plain = (h: string): string => h.replace(/<br\s*\/?>|<\/(?:span|div|td|th|b|em|li)>(?=<)/gi, ' ').replace(/<[^>]*>/g, '').replace(/&(?:#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m) => ENT[m] ?? (m.startsWith('&#x') ? String.fromCodePoint(parseInt(m.slice(3, -1), 16)) : m.startsWith('&#') ? String.fromCodePoint(Number(m.slice(2, -1))) : m)).replace(/\s+/g, ' ').trim();
/** Markdown marks off a line of text: **bold**, *em*, `code`, [text](url). */
export const unmark = (s: string): string => s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(\*\*|__)(.+?)\1/g, '$2').replace(/(\*|_)(.+?)\1/g, '$2').replace(/`([^`]+)`/g, '$1').replace(/\s+/g, ' ').trim();

/** The Markdown subset the site uses (headings, paragraphs, bullet and numbered lists) as blocks. A level 1 heading is dropped
 *  when `dropH1` (the screen title already shows it). */
export function mdBlocks(md: string, o: { dropH1?: boolean } = {}): Block[] {
  const out: Block[] = [];
  let para: string[] = [], items: string[] = [];
  const flushP = () => { if (para.length) out.push({ t: 'p', text: unmark(para.join(' ')) }); para = []; };
  const flushL = () => { if (items.length) out.push({ t: 'bullets', items: items.map(unmark) }); items = []; };
  for (const raw of md.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    const h = /^(#{1,4})\s+(.*)$/.exec(line), li = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (!line) { flushP(); flushL(); continue; }
    if (h) { flushP(); flushL(); const n = (h[1] ?? '').length; if (n === 1 && o.dropH1) continue; out.push({ t: n <= 2 ? 'h2' : 'h3', text: unmark(h[2] ?? '') }); continue; }
    if (li) { flushP(); items.push(li[1] ?? ''); continue; }
    flushL(); para.push(line);
  }
  flushP(); flushL();
  return out;
}

/** The kit's safe HTML (headings, paragraphs, lists) as blocks. */
export function htmlBlocks(html: string): Block[] {
  const out: Block[] = [];
  const re = /<(h[1-6]|p|ol|li|blockquote|aside|table|pre)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let list: string[] = [], m: RegExpExecArray | null;
  const flush = () => { if (list.length) out.push({ t: 'bullets', items: list }); list = []; };
  while ((m = re.exec(html))) {
    const tag = (m[1] ?? '').toLowerCase(), text = plain((m[2] ?? '').replace(/(<span class="gd-lbl">[^<]*)(<\/span>)/, '$1: $2'));
    if (!text) continue;
    if (tag === 'li') { list.push(text); continue; }
    flush();
    if (tag === 'ol') {   // numbered steps keep their numbers; the guide writes the number inside the row
      const start = Number(/^<ol[^>]*\bstart="(\d+)"/i.exec(m[0])?.[1] ?? 1);
      [...(m[2] ?? '').matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].forEach((x, i) => out.push({ t: 'p', text: `${start + i}. ${plain((x[1] ?? '').replace(/^\s*<(span|b)\b[^>]*>\d+<\/\1>/i, '').replace(/^(\s*<span>[^<]*)(<\/span><em>)/i, '$1: $2'))}` }));
      continue;
    }
    if (tag === 'table') {
      const rows = [...(m[2] ?? '').matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((r) => [...(r[1] ?? '').matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => plain(c[1] ?? '')));
      const head = /<th\b/i.test(m[2] ?? '') ? rows.shift() ?? [] : [];
      for (const r of rows) out.push({ t: 'card', blocks: [{ t: 'h3', text: r[0] ?? '' }, ...r.slice(1).filter(Boolean).map((c, i): Block => ({ t: 'p', text: head[i + 1] ? `${head[i + 1]}: ${c}` : c }))] });
      continue;
    }
    if (tag === 'aside') { out.push({ t: 'note', tone: /gd-box--warn/.test(m[0]) ? 'warn' : 'accent', text }); continue; }
    out.push(tag === 'h1' || tag === 'h2' ? { t: 'h2', text } : tag.startsWith('h') ? { t: 'h3', text } : tag === 'pre' ? { t: 'code', text } : { t: 'p', text });
  }
  flush();
  return out;
}

/** "2026-11-30T..." as "November 30, 2026" (en-CA, Toronto), the same as the site's legal and notes pages. */
export const longDate = (iso: string): string => new Date(iso).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Toronto' });
