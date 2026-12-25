import 'server-only';
import { bugShotKey, readBugReport } from '@almash/kit/bug-report';
import { env } from '@/lib/env';
import { SCHEMA_MARKER } from '@/lib/schema-marker';
import { files } from '../files';
import { refuse, type Ctx } from './index';
import type { ActResult } from '@almash/kit/native-app/view';
import { mobileDoor } from './staff-auth';

// "Report a problem" from the phone, with up to three pictures: the website's own route (src/app/api/bug-report/route.ts) for
// the app's token. The kit's reader checks the words, the size and the picture's type from its bytes; the pictures are stored
// privately; the database makes the report.
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export async function sendBugReport(c: Ctx): Promise<ActResult> {
  const st = c.staff!, b = c.body, where = str(b.screen, 200), portal = st.role === 'admin' ? 'admin' : 'staff';
  const f = new FormData();
  f.set('report', JSON.stringify({ happened: str(b.happened, 4000), expected: str(b.expected, 2000), steps: [where ? `Screen in the app: ${where}` : '', str(b.steps, 3500)].filter(Boolean).join('\n'), severity: str(b.severity, 20), portal, page: '/app', context: { platform: 'phone app', title: where } }));
  for (const k of ['picture_1', 'picture_2', 'picture_3']) { const p = b[k]; if (p instanceof Blob && p.size > 0) f.append('shot', p); }
  const r = await readBugReport(f, { origin: new URL(env.appUrl).origin, portals: ['staff', 'admin'], schema: SCHEMA_MARKER, userAgent: 'TokenRocket phone app' });
  if (!r.ok) return refuse('refused', r.message, r.status);
  const screenshots: Array<{ path: string; mime: string; bytes: number; kind: string }> = [];
  for (const shot of r.shots) {
    const path = bugShotKey(r.report.id, shot.ext);
    await files().put(path, shot.bytes, shot.mime).catch(() => refuse('refused', 'The pictures could not be saved just now. Send the report again in a minute.', 503));
    screenshots.push({ path, mime: shot.mime, bytes: shot.bytes.length, kind: shot.kind });
  }
  await mobileDoor(st, 'staff_do', 'bug_report', { ...r.report, screenshots });
  return { message: 'Thank you. An Admin has your report. You can follow it on this page.' };
}
