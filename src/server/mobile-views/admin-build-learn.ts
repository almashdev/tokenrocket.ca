// Admin pages as view documents (REQ-094), part 3: investors, academy setup and the investor deck. Pure, see admin-build.ts.
import type { Block, Item, ViewDoc } from '@almash/kit/native-app/view';
import type { AcademyAdminData, Deck, DeckUpdate } from '@almash/kit/learn';
import type { InvestorAdmin, LibraryItem } from '@almash/kit/investor';
import { isoDay } from '@almash/kit/time';
import { longDate } from '../../lib/dates.ts';
import { act, flag, form, list, long, num, pdfField, pick, txt } from './admin-build.ts';

// ---------------------------------------------------------------- investors
const longDay = (s: string | null | undefined): string => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? ''); return m ? `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : ''; };
export function investorsDoc(d: InvestorAdmin): ViewDoc {
  const kinds = d.library.kinds;
  const blocks: Block[] = [{ t: 'h2', text: 'Documents' }, { t: 'quiet', text: 'A replacement is a new version: every earlier one stays here. Every active investor is emailed once per version.' }];
  for (const k of kinds) {
    blocks.push({ t: 'h3', text: k.label });
    if (!k.items.length) blocks.push(list([], 'Nothing in this section yet.'));
    for (const i of k.items as LibraryItem[]) blocks.push({ t: 'card', blocks: [{ t: 'p', text: i.title }, { t: 'badges', items: i.archived ? [{ text: 'Hidden' }] : [] }, { t: 'quiet', text: `Version ${i.version}, updated ${longDay(i.updated_on)}` },
      { t: 'button', label: i.archived ? 'Show to investors' : 'Hide from investors', kind: 'quiet', act: act('investor_archive', i.archived ? 'Show to investors' : 'Hide from investors', { params: { item: i.id, archived: i.archived ? 'false' : 'true' } }) },
      form(`doc-${i.id}`, [pdfField('New PDF (under 20 MB)', false), txt('link_url', 'Or a link to the deck (https)', '', { hint: 'https://' }), txt('note', 'What changed (optional)')], act('investor_save_document', `Add version ${i.version + 1}`, { params: { item: i.id } })),
      { t: 'h3', text: 'Versions' },
      ...(i.history ?? []).map((h): Block => ({ t: 'card', blocks: [{ t: 'p', text: `Version ${h.version}, ${longDay(h.created_at)}${h.uploaded_by ? `, ${h.uploaded_by}` : ''}${h.note ? `: ${h.note}` : ''}` },
        { t: 'button', label: 'Open', kind: 'quiet', act: act('file', 'Open', { params: { kind: 'investor', id: h.id, name: `${i.title}-v${h.version}` } }) }] }))] });
  }
  blocks.push({ t: 'h3', text: 'Add a document' }, form('doc-new', [pick('kind', 'Section', kinds[0]?.key ?? '_new', [...kinds.map((k): [string, string] => [k.key, k.label]), ['_new', 'A new section']], true), txt('kind_label', 'New section name (only for a new section)'), txt('title', 'Title', '', { required: true }), pdfField('PDF (under 20 MB)', false), txt('link_url', 'Or a link to the deck (https)', '', { hint: 'https://' })], act('investor_save_document', 'Add the document')),
    { t: 'h2', text: 'People' }, { t: 'quiet', text: 'An investor signs in with a one-time link emailed to them. Pausing or ending an investor signs them out at once.' });
  if (!d.investors.length) blocks.push(list([], 'No investor yet.'));
  for (const v of d.investors) blocks.push({ t: 'card', blocks: [{ t: 'p', text: v.name }, { t: 'badges', items: [{ text: v.status, tone: v.status === 'active' ? 'ok' : undefined }] }, { t: 'quiet', text: `${v.email}${v.last_seen_at ? `, last seen ${longDay(v.last_seen_at)}` : ', not signed in yet'}` },
    ...(v.status === 'active' ? [{ t: 'button', label: 'View as', kind: 'quiet', act: act('view_as', 'View as', { params: { id: v.id } }) } as Block] : []),
    ...(v.status === 'active' ? [{ t: 'button', label: 'Send sign-in link', kind: 'quiet', act: act('investor_send_link', 'Send sign-in link', { params: { id: v.id, name: v.name }, confirm: `Email a sign-in link to ${v.name}?` }) } as Block] : []),
    { t: 'button', label: v.status === 'active' ? 'Pause' : 'Let in again', kind: 'quiet', act: act('investor_save', v.status === 'active' ? 'Pause' : 'Let in again', { params: { id: v.id, status: v.status === 'active' ? 'paused' : 'active' }, confirm: v.status === 'active' ? `Pause ${v.name}? They are signed out at once.` : undefined }) }] });
  blocks.push({ t: 'h3', text: 'Add an investor' }, form('investor-new', [txt('name', 'Name', '', { required: true }), { id: 'email', kind: 'email', label: 'Email', value: '', required: true }, txt('note', 'Note (optional, staff only)')], act('investor_save', 'Add and send the portal link')));
  return { title: 'Investors', blocks, path: '/admin/investors' };
}

// ---------------------------------------------------------------- academy setup
const scenesText = (scenes: Array<{ caption: string; points?: string[]; say?: string }>): string => scenes.map((s) => [s.caption, ...(s.points ?? []).map((p) => `- ${p}`), ...(s.say ? [`Say: ${s.say}`] : [])].join('\n')).join('\n\n');
export function academyDoc(d: AcademyAdminData): ViewDoc {
  const blocks: Block[] = [{ t: 'quiet', text: 'The lessons and quizzes come with each release. An edit here is kept when new content arrives; the section then shows Edited here.' },
    { t: 'h2', text: 'Pass mark and gate' }, form('settings', [num('pass_pct', 'Pass mark (%)', Math.round(d.settings.pass_bps / 100), { required: true }), flag('gate', 'Gate: staff open only the academy and the guide until they pass their path', d.settings.gate)], act('academy_save', 'Save settings', { params: { op: 'settings' } })),
    list(d.progress.map((p) => ({ id: p.staff_id, title: p.name, detail: p.role, trailing: `${p.passed} of ${p.total} passed, ${p.attempts} tries${p.last_at ? `, ${isoDay(p.last_at)}` : ''}` })), 'No staff yet.', 'Progress'),
    list(d.paths.map((p) => ({ id: p.code, title: p.title, detail: `For ${p.roles.join(', ')}: ${p.sections.length ? p.sections.map((c) => d.sections.find((s) => s.slug === c)?.title ?? c).join(', ') : 'no sections yet'}` })), 'No path yet. Paths come with each release.', 'Paths')];
  for (const s of d.sections) {
    const inner: Block[] = [{ t: 'h2', text: s.title }, ...(s.edited ? [{ t: 'badges', items: [{ text: 'Edited here', tone: 'accent' }] } as Block] : []),
      form(`sec-${s.slug}`, [txt('title', 'Title', s.title, { required: true }), txt('blurb', 'Blurb', s.blurb)], act('academy_save', 'Save section', { params: { op: 'section', slug: s.slug } }))];
    for (const l of s.lessons) inner.push({ t: 'h3', text: `Lesson ${l.sort + 1}: ${l.title}` }, form(`les-${l.id}`, [txt('title', 'Title', l.title, { required: true }), long('scenes', 'Scenes', scenesText(l.scenes), { required: true, hint: 'One per block; first line the caption, "- " lines are points, "Say:" is read aloud' })], act('academy_save', 'Save lesson', { params: { op: 'lesson', id: l.id } })));
    for (const q of s.questions) inner.push({ t: 'h3', text: `Question ${q.sort + 1}: ${q.prompt}` }, form(`q-${q.id}`, questionFields(q), act('academy_save', 'Save question', { params: { op: 'question', id: q.id } })),
      { t: 'button', label: 'Delete question', kind: 'quiet', act: act('academy_save', 'Delete question', { kind: 'danger', params: { op: 'question_delete', id: q.id }, confirm: 'Delete this question?' }) });
    inner.push({ t: 'h3', text: 'Add a question' }, form(`qa-${s.slug}`, questionFields(null), act('academy_save', 'Add question', { params: { op: 'question_add', slug: s.slug } })));
    blocks.push({ t: 'card', blocks: inner });
  }
  return { title: 'Academy setup', blocks, path: '/admin/academy' };
}
function questionFields(q: { prompt: string; options: string[]; answer: number; explain?: string } | null) {
  return [txt('prompt', 'Question', q?.prompt ?? '', { required: true }), long('options', 'Options, one per line', q?.options.join('\n') ?? '', { required: true }), num('answer', 'Right answer (number of the option)', q ? q.answer + 1 : '', { required: true }), txt('explain', 'Explanation', q?.explain ?? '')];
}
// ---------------------------------------------------------------- deck
export function deckDoc(deck: Deck, updates: DeckUpdate[]): ViewDoc {
  const blocks: Block[] = [{ t: 'quiet', text: `${deck.business}${deck.asOf ? `, as of ${longDate(deck.asOf)}` : ''}. ${deck.slides.length} slides.` }];
  deck.slides.forEach((s, i) => {
    const inner: Block[] = [{ t: 'quiet', text: `Slide ${i + 1}` }, { t: s.kind === 'title' ? 'h1' : 'h2', text: s.title }];
    switch (s.kind) {
      case 'title': if (s.subtitle) inner.push({ t: 'p', text: s.subtitle }); break;
      case 'points': inner.push(list(s.points.map((p, n) => ({ id: `p${n}`, title: p })), '')); break;
      case 'text': inner.push({ t: 'p', text: s.body }); break;
      case 'figures': inner.push({ t: 'stats', items: s.figures.map((f) => ({ label: `${f.label} (${f.source})`, value: f.value })) }); break;
      case 'updates': inner.push(updates.length ? list(updates.slice(0, s.count ?? 3).map((u): Item => ({ id: u.id, title: u.title, detail: u.summary, trailing: u.date ?? undefined })), '') : { t: 'quiet', text: 'No release notes yet.' }); break;
    }
    if (s.note) inner.push({ t: 'quiet', text: s.note });
    blocks.push({ t: 'card', blocks: inner });
  });
  blocks.push({ t: 'h2', text: 'Investor updates' });
  if (!updates.length) blocks.push(list([], 'No release notes yet.'));
  for (const u of updates) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: `${u.title}${u.date ? ` (${u.date})` : ''}` }, { t: 'p', text: u.summary }, ...(u.points.length ? [list(u.points.map((p, n) => ({ id: `u${n}`, title: p })), '')] : [])] });
  return { title: deck.title, blocks, path: '/admin/deck' };
}
