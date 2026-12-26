import { agentRoute } from '@almash/kit/agents';
import { askedIn, siteAnswer } from '@almash/kit/chat';
import { tokenRocketChat } from '@/features/chat/brand';
import { rpc } from '@/lib/db/repo';
import { site } from '@/lib/site';
import { siteAi } from '@/server/site-ai';

// The staff agents' one address (REQ-050): the agent's own key as a Bearer token, only its hash goes on. app.agent_op checks everything.
export const dynamic = 'force-dynamic';
export const POST = agentRoute((hash, op, args) => rpc('agent_op', { p_key_hash: hash, p_op: op, p_args: args }), {}, undefined,
  // before an agent starts: the site's own code, then its AI, answer a form, an email or a message when the facts hold the answer (REQ-142)
  async ({ record }) => { const text = askedIn(record); return text ? siteAnswer(tokenRocketChat(await site()), siteAi(), { text }) : null; });
