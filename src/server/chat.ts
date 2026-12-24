import 'server-only';
import { knownAnswer, rulesAgent, type ChatDb, type StaffDb, type VisitorDeps } from '@almash/kit/chat';
import { rpc } from '@/lib/db/repo';
import { site } from '@/lib/site';
import { tokenRocketChat } from '@/features/chat/brand';
import { door } from './staff-session';

type J = Record<string, unknown>;

/** The visitor's chat functions: called by the site's own route, with the visitor's secret token. */
export const chatDb: ChatDb = {
  open: (p) => rpc<J>('chat_open', { p }),
  poll: (token, after) => rpc<J>('chat_poll', { p_token: token, p_after: after }),
  typing: (token) => rpc<boolean>('chat_typing', { p_token: token }),
  visitorMessage: (token, body) => rpc<J>('chat_visitor_message', { p_token: token, p_body: body }),
  aiReply: (token, p) => rpc<J>('chat_ai_reply', { p_token: token, p }),
  handoff: (token, reason, message) => rpc<J>('chat_handoff', { p_token: token, p_reason: reason, p_message: message ?? null }),
  contact: (token, p) => rpc<J>('chat_contact', { p_token: token, p }),
  staffNote: (token, note) => rpc<J>('chat_staff_note', { p_token: token, p_note: note })
};

/** The assistant: plain code (kit rulesAgent, REQ-086), no model. What it cannot answer goes to a person. */
export const visitorDeps: VisitorDeps = {
  db: chatDb,
  greeting: () => 'Hi, this is TokenRocket. Ask about launches, community or campaigns. A person from the team can join this chat.',
  // while the chat waits for a person, a question the site already answers in words is answered at once
  async known(st, text) { return knownAnswer(tokenRocketChat(await site()), { history: st.history, text }); },
  async answer(st, text) {
    const s = await site();
    return rulesAgent(tokenRocketChat(s), { ...st, text });
  }
};

/** The staff inbox: every call goes through the door, so a suspended person is out on the next request. */
export const staffDb: StaffDb = {
  inbox: (_by, p) => door<J>('staff_read', 'chat_inbox', p),
  counts: () => door<J>('staff_read', 'chat_counts'),
  thread: (_by, p) => door<J>('staff_read', 'chat_thread', p),
  act: (_by, action, p) => door<J>('staff_do', 'chat_do', { ...p, action }),
  // the visitor has left the page: the answer goes to the email they gave, once per ten minutes (REQ-035)
  away: (m) => rpc('chat_reply_email', { p_to: m.email, p_name: m.name, p_body: m.body, p_once: m.once })
};
