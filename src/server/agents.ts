import 'server-only';
import { deskAction, type AgentOverview } from '@almash/kit/agents';
import { DbError, rpc } from '@/lib/db/repo';

// The Agents page (REQ-050), for the website and the app: what a person sees, and their buttons. app.agent_desk_do decides who may
// do what; a refusal comes back in its own words.
export const agentOverview = (staff: string) => rpc<AgentOverview>('agent_overview', { p_staff: staff });
export async function agentDo(staff: string, form: FormData): Promise<{ ok: true } | { ok: false; message: string }> {
  const a = deskAction(form);
  if (!a) return { ok: false, message: 'That action is not available.' };
  try { await rpc('agent_desk_do', { p_staff: staff, p_action: a.action, p: a.p }); return { ok: true }; }
  catch (e) { return { ok: false, message: e instanceof DbError ? e.message : 'That did not work. Try again.' }; }
}
