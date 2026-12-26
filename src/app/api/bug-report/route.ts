import { createBugReportRoute } from '@almash/kit/bug-report/route';
import { env } from '@/lib/env';
import { rpc } from '@/lib/db/repo';
import { SCHEMA_MARKER } from '@/lib/schema-marker';
import { files } from '@/server/files';
import { currentStaff, door } from '@/server/staff-session';
import { uploadRpc } from '@/server/uploads';

// "Report a problem" (kit bug-report): each picture goes out in the background as soon as it is chosen, the report follows when they
// are there, or everything comes in one form. Staff only. The pictures are stored privately; the database checks the rest and makes
// an urgent To do for "blocks my work". A picture whose report never came goes after 8 days (the bug_pictures job).
export const dynamic = 'force-dynamic';
export const POST = createBugReportRoute({
  staff: currentStaff, origin: new URL(env.appUrl).origin, portals: ['staff', 'admin'], schema: SCHEMA_MARKER, rpc: uploadRpc,
  put: (path, bytes, mime) => files().put(path, bytes, mime), drop: (path) => files().delete(path),
  room: (who) => rpc<boolean>('rate_check', { p_key: `bug-shot:${who.id}`, p_max: 60, p_window: '1 hour' }),
  create: async (who, report) => ({ ok: true, ...await door<{ number?: string }>('staff_do', 'bug_report', { ...report, portal: who.role === 'admin' ? 'admin' : 'staff' }) })
});
