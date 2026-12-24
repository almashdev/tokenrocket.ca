import '@almash/kit/agents/agents.css';
import './agents-page.css';
import { AgentsPanel } from '@almash/kit/agents/view';
import { agentDesk } from '@/server/actions/staff';
import { agentOverview } from '@/server/agents';
import { requireStaff } from '@/server/staff-session';

// The Agents page (REQ-050), one for Admin > Agents and Staff > Agents. The database decides what each person sees.
export async function AgentsPage({ admin = false, q }: { admin?: boolean; q: { error?: string; done?: string } }) {
  const s = await requireStaff(admin);
  const d = await agentOverview(s.id);
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Agents</h1>
    <AgentsPanel d={d} act={agentDesk} notice={q.error ? { text: q.error.slice(0, 300), bad: true } : q.done ? { text: 'Saved.' } : null} />
  </>);
}
