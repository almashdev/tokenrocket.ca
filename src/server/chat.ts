import 'server-only';
import { runAgent, localModel, STEP_SCHEMA, type ChatDb, type StaffDb, type VisitorDeps } from '@almash/kit/chat';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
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

/** The assistant: the server's own model only. With no model address set, every chat goes to a person (a hand-over with a note). */
export const visitorDeps: VisitorDeps = {
  db: chatDb,
  greeting: () => 'Hi, this is TokenRocket. Ask about launches, community or campaigns. A person from the team can join this chat.',
  async answer(st, text) {
    const s = await site();
    const model = localModel({ base: env.llmUrl ?? '', model: env.llmModel, schema: STEP_SCHEMA });
    if (!env.llmUrl || !env.llmModel) return { ok: false, error: 'unavailable: no local model is set', usage: { inputTokens: 0, outputTokens: 0 }, handoff: { reason: 'the assistant is not available' }, meta: { tools: [] } };
    return runAgent(tokenRocketChat(s), model, { ...st, text });
  }
};

/** The staff inbox: every call goes through the door, so a suspended person is out on the next request. */
export const staffDb: StaffDb = {
  inbox: (_by, p) => door<J>('staff_read', 'chat_inbox', p),
  counts: () => door<J>('staff_read', 'chat_counts'),
  thread: (_by, p) => door<J>('staff_read', 'chat_thread', p),
  act: (_by, action, p) => door<J>('staff_do', 'chat_do', { ...p, action })
};
