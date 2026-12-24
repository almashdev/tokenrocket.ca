import { agentRoute } from '@almash/kit/agents';
import { rpc } from '@/lib/db/repo';

// The staff agents' one address (REQ-050): the agent's own key as a Bearer token, only its hash goes on. app.agent_op checks everything.
export const dynamic = 'force-dynamic';
export const POST = agentRoute((hash, op, args) => rpc('agent_op', { p_key_hash: hash, p_op: op, p_args: args }));
