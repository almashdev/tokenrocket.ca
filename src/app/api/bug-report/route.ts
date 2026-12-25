import { env } from '@/lib/env';
import { readBugReport, bugShotKey } from '@almash/kit/bug-report';
import { currentStaff, doorAction } from '@/server/staff-session';
import { files } from '@/server/files';
import { SCHEMA_MARKER } from '@/lib/schema-marker';
import { json } from '@/server/request';

// "Report a problem": the form the kit's button sends (what happened, expected, steps, how bad, the page, the browser's last errors
// and up to six pictures). Staff only. The pictures are stored privately; the database checks the rest and makes an urgent To do
// for "blocks my work".
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff();
  if (!s) return json({ ok: false, message: 'Sign in again to send a report.' }, 401);
  const form = await req.formData().catch(() => null);
  const r = await readBugReport(form, { origin: new URL(env.appUrl).origin, portals: ['staff', 'admin'], schema: SCHEMA_MARKER, userAgent: req.headers.get('user-agent') });
  if (!r.ok) return json({ ok: false, message: r.message }, r.status);
  const screenshots: Array<{ path: string; mime: string; bytes: number; kind: string }> = [];
  try {
    for (const shot of r.shots) {
      const path = bugShotKey(r.report.id, shot.ext);
      await files().put(path, shot.bytes, shot.mime);
      screenshots.push({ path, mime: shot.mime, bytes: shot.bytes.length, kind: shot.kind });
    }
  } catch { return json({ ok: false, message: 'The pictures could not be saved just now. Send the report again in a minute.' }, 503); }
  const out = await doorAction('staff_do', 'bug_report', { ...r.report, portal: s.role === 'admin' ? 'admin' : 'staff', screenshots });
  return out.ok ? json({ ok: true }) : json({ ok: false, message: out.message }, 422);
}
