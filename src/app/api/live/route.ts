import { rpc } from '@/lib/db/repo';
import { currentStaff } from '@/server/staff-session';
import { json } from '@/server/request';

// Live updates by polling: a staff screen asks for the topic versions and refetches only when one changed.
export const dynamic = 'force-dynamic';
export async function GET(): Promise<Response> {
  if (!(await currentStaff())) return json({ error: 'unauthorized' }, 401);
  return json(await rpc('live_versions'));
}
