import 'server-only';
import { INBOX_TABS, inboxAction, type HistoryRow, type InboxList, type InboxTab, type InboxThread } from '@almash/kit/inbox';
import { passMailOn } from '@almash/kit/mail-in';
import type { ActResult, ViewDoc } from '@almash/kit/native-app/view';
import { inboxDeps } from '../inbox';
import { refuse, type Ctx } from './index';
import { historyDoc, inboxDoc, threadDoc } from './inbox-view';
import { mobileDoor } from './staff-auth';

// The inbox in the app (0154): the website's own reads and actions (kit inbox). The database decides what the person sees and may do.
const KEY = /^[\w:-]{1,120}$/;
const ask = async <T>(c: Ctx, body: Record<string, unknown>): Promise<T> => {
  const s = c.staff!, r = await inboxAction(await inboxDeps(s.id, (call, name, p) => mobileDoor(s, call, name, p)), body);
  return r.ok === false ? refuse('refused', String(r.error), 422) : r.data as T;
};
export async function inboxView(c: Ctx): Promise<ViewDoc> {
  const key = c.query.get('c') ?? '', person = c.query.get('person') ?? '', role = c.staff!.role;
  if (KEY.test(key)) return threadDoc(await ask<InboxThread>(c, { action: 'read', what: 'thread', c: key }), role);
  if (KEY.test(person)) return historyDoc((await ask<{ rows: HistoryRow[] }>(c, { action: 'read', what: 'history', person })).rows);
  const tab = (INBOX_TABS.find(([k]) => k === c.query.get('tab'))?.[0] ?? 'waiting') as InboxTab, q = (c.query.get('q') ?? '').slice(0, 80);
  return inboxDoc(await ask<InboxList>(c, { action: 'read', what: 'list', tab, q }), tab, q, role);
}
const act = (body: (c: Ctx) => Record<string, unknown> | Promise<Record<string, unknown>>) => async (c: Ctx): Promise<ActResult> => {
  const r = await ask<{ c?: string } | undefined>(c, await body(c));
  return r?.c && r.c !== c.body.c ? { to: `/staff/inbox?c=${encodeURIComponent(r.c)}` } : {};   // linking changes the address of the conversation
};
/** Every button is the door's inbox_do, or lead_email for an email. */
export const inboxActs = {
  ...Object.fromEntries((['link', 'unlink', 'take', 'release', 'done'] as const).map((d) => [d, act((c) => ({ action: 'do', do: d, c: c.body.c, to: d === 'link' ? c.body.to : undefined, at: d === 'done' ? c.body.at : undefined }))])),
  answer: act(async (c) => {
    const by = String(c.body.by || c.body.way), t = await ask<InboxThread>(c, { action: 'read', what: 'thread', c: c.body.c }), way = t.ways.find((w) => w.channel === by);
    if (!way) return refuse('refused', 'This conversation cannot be answered that way.', 422);
    // the address they saw when they started to write: another one is refused
    return way.channel === 'email' ? { action: 'email', id: way.id, to: c.body.to, subject: c.body.subject, body: c.body.body } : { action: 'do', do: 'reply', c: t.c, channel: way.channel, id: way.id, body: c.body.body };
  })
};
/** "This is a customer" on an email that was set aside: it becomes a lead and its conversation opens. */
export const mail_customer = async (c: Ctx): Promise<ActResult> => ({ to: `/staff/inbox?c=lead:${await passMailOn((p) => mobileDoor(c.staff!, 'staff_do', 'mail_customer', p), String(c.body.id ?? ''))}` });
