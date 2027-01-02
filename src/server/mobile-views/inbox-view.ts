// The inbox as view documents (0155, REQ-094): the same reads, words and buttons as the kit's website inbox. Pure, so node --test reads it.
import { INBOX_EMPTY, INBOX_TABS, answerSubject, newestShown, waitFor, wayFirst, type HistoryRow, type InboxList, type InboxTab, type InboxThread } from '@almash/kit/inbox';
import { asideRows } from '@almash/kit/mail-in';
import type { MailRow } from '@almash/kit/mail-in/MailList';
import type { Act, Block, Field, ViewDoc } from '@almash/kit/native-app/view';
import { shortWhen as when } from '../../lib/dates.ts';
import { CHANNEL_WORD } from '../../features/inbox/words.ts';

const PAGE = '/staff/inbox';
const at = (o: Record<string, string>) => `${PAGE}?${new URLSearchParams(o)}`;
const button = (act: string, label: string, params: Act['params'], kind: 'primary' | 'quiet' = 'quiet'): Block => ({ t: 'button', label, kind, act: { act, label, params, kind } });
const go = (label: string, to: string): Block => ({ t: 'button', label, to, kind: 'quiet' });
const quiet = (text: string): Block => ({ t: 'quiet', text });
const join = (x: unknown[], sep = '. ') => x.filter(Boolean).join(sep);
const channel = (c: string): string => (CHANNEL_WORD as Record<string, string>)[c] ?? c;

export function inboxDoc(l: InboxList, tab: InboxTab, find: string, role: string): ViewDoc {
  const n: Partial<Record<InboxTab, number>> = l.counts;
  return { title: 'Inbox', path: PAGE, search: true, live: 30, blocks: [
    ...(find ? [] : [{ t: 'chips', items: INBOX_TABS.filter(([k]) => k !== 'link' || n.link || tab === k).map(([k, w]) => ({ label: `${w}${n[k] ? ` ${n[k]}` : ''}`, to: at({ tab: k }), on: k === tab })) } as Block]),
    { t: 'list', empty: find ? 'No conversation has these words.' : INBOX_EMPTY[tab], items: l.rows.map((r) => ({ id: r.c, title: r.name ?? 'Visitor', detail: join([`${r.ours ? 'You: ' : ''}${r.words}`, join([...r.channels.map(channel), r.at && when(r.at), r.guess && `may be ${r.guess}`, r.with], ', ')], ' | '), to: at({ c: r.c }),
      ...(r.waits ? { badge: { text: `Waits ${waitFor(r.since)}`, tone: 'warn' as const } } : {}) })) },
    ...(l.more ? [quiet('The first 50. Search for the others.')] : []),
    ...(tab === 'aside' && !find && ['admin', 'sales'].includes(role) ? [go('Was a customer set aside by mistake?', '/staff/leads?tab=aside')] : [])] };
}
/** can_take and can_done: who may answer may take it, give it back and say it needs no answer. To read it is not enough */
export function threadDoc(t: InboxThread & { can_take?: boolean; can_done?: boolean }, role: string): ViewDoc {
  const here = { c: t.c }, by = wayFirst(t), mail = t.ways.find((w) => w.channel === 'email');
  const fields: Field[] = [...(t.ways.length > 1 ? [{ id: 'by', kind: 'select', label: 'Answer by', value: by?.channel, options: t.ways.map((w) => ({ value: w.channel, label: channel(w.channel) })) } as Field] : []),
    ...(mail ? [{ id: 'subject', kind: 'text', label: t.ways.length > 1 ? 'Subject, for an email' : `Subject of the email to ${mail.to}`, value: answerSubject(t.lines, 'Your message to TokenRocket') } as Field] : []),
    { id: 'body', kind: 'long', label: 'Your answer', required: true }];
  return { title: t.name ?? 'Visitor', path: PAGE, live: 15, blocks: [
    quiet(join([t.waits ? `Waits ${waitFor(t.since)}` : 'Nobody waits', t.with && `with ${t.with}`], ', ')),
    ...(t.card?.url ? [go('Open the client', t.card.url)] : t.lead && role !== 'delivery' ? [go('Open the lead', `/staff/leads/${t.lead}`)] : []),
    ...(t.card?.records?.length ? [{ t: 'list', empty: '', items: t.card.records.map((r) => ({ id: r.label, title: r.label, detail: r.status ?? '', to: r.url ?? undefined })) } as Block] : []),
    ...(t.guess && t.can_link ? [{ t: 'note', tone: 'warn', text: `Is this ${t.guess.label ?? 'the same person'}?` } as Block, button('link', 'Yes, link', { ...here, to: t.guess.key }), button('unlink', 'Not them', here)] : []),
    { t: 'list', empty: 'No messages yet.', items: t.lines.map((l, i) => ({ id: String(i), title: l.body ?? '', detail: join([l.note ? 'Only staff' : l.sent ? l.who ?? 'Us' : 'Them', channel(l.channel), when(l.at), l.state], ', ') })) },
    ...(by ? [{ t: 'form', id: 'answer', fields, submit: { act: 'answer', label: 'Send', kind: 'primary', params: { ...here, way: by.channel, to: mail?.to ?? '' } } } as Block] : []),
    ...(t.can_take ? [t.mine ? button('release', 'Give back', here) : button('take', t.with ? `Take from ${t.with}` : 'Take it', here)] : []), ...(t.can_done && t.waits ? [button('done', 'No answer needed', { ...here, at: newestShown(t.lines) ?? '' })] : [])
  ], pull: [{ id: 'inbox', label: 'Inbox', to: PAGE }] };
}
export const historyDoc = (rows: HistoryRow[]): ViewDoc => ({ title: 'History', path: PAGE, blocks: [{ t: 'list', empty: 'Nothing yet.', items: rows.map((r, i) => ({ id: String(i), title: join([r.title, r.detail], ': '), detail: join([when(r.at), r.channel && channel(r.channel), r.kind === 'message' && (r.sent ? 'from us' : 'from them')], ', '), to: r.url })) }] });
/** Emails that were set aside, with the reason; "This is a customer" passes one on. */
export const asideBlocks = (rows: MailRow[]): Block[] => [
  ...(rows.length ? [] : [quiet('No email is set aside.')]),
  ...asideRows(rows).map((m): Block => ({ t: 'card', blocks: [{ t: 'badges', items: [{ text: m.reason }] }, { t: 'p', text: m.subject }, quiet(`${m.from}, ${when(m.at)}`), ...(m.body ? [quiet(m.body.slice(0, 400))] : []), ...(m.button ? [button('mail_customer', m.button, { id: m.id })] : [])] })),
  ...(rows.length === 50 ? [go('Older emails', `/staff/leads?${new URLSearchParams({ tab: 'aside', before: rows[49]!.at })}`)] : [])];
