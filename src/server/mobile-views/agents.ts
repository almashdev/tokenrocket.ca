import 'server-only';
import type { ActResult } from '@almash/kit/native-app/view';
import { agentDo } from '../agents';
import { refuse, type Ctx } from './index';

// The Agents page's buttons in the app (REQ-050): the same action the website form sends.
const agentAct = (action: string, message: string) => async (c: Ctx): Promise<ActResult> => {
  const f = new FormData();
  for (const [k, v] of Object.entries(c.body)) if (typeof v === 'string' && v) f.set(k, v);
  f.set('action', action);
  const r = await agentDo(c.staff!.id, f);
  return r.ok ? { message } : refuse('refused', r.message, 422);
};
export const agentActs = { agent_ask: agentAct('ask', 'Asked. The agent takes it next.'), agent_cancel: agentAct('cancel', 'Cancelled.'), agent_retry: agentAct('retry', 'It runs again.'), agent_undo: agentAct('undo', 'Put back.'),
  agent_switch: agentAct('switch', 'Saved.'), agent_note: agentAct('note', 'Saved.'), agent_forget: agentAct('forget', 'Removed.'),
  agent_know_add: agentAct('know_add', 'Saved.'), agent_know_on: agentAct('know_on', 'Saved.'), agent_know_off: agentAct('know_off', 'Taken away.') };
