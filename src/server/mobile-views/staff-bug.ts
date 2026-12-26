import 'server-only';
import { bugShotKey, imageKind, readBugReport } from '@almash/kit/bug-report';
import { DbError } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { SCHEMA_MARKER } from '@/lib/schema-marker';
import { files } from '../files';
import { once, type No } from '../uploads';
import { refuse, type Ctx } from './index';
import type { ActResult } from '@almash/kit/native-app/view';
import { mobileDoor } from './staff-auth';

// "Report a problem" from the phone: the website's own route (src/app/api/bug-report/route.ts) for the app's token. The app sends
// each picture in the background as soon as it is chosen (`picture`), and the report names them (`pictures`). Until then a
// picture waits in a private folder of its sender, so nobody can name somebody else's; what no report took goes after 8 days (the bug_pictures job).
// An older app sends up to three pictures with the form (picture_1 to picture_3). The kit's reader checks the words, the size
// and the picture's type from its bytes; the pictures are stored privately; the database makes the report.
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const PICTURE_MAX = 5 * 1024 * 1024;
const NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/;
const waiting = (staff: string) => `bug-reports/waiting/${staff}`;
const answer = <T extends { ok: true }>(r: T | No): T => (r.ok ? r : refuse('refused', r.message, r.status ?? 422));

/** One picture, before its report. The same key is the same picture: sent twice, it is stored once. */
export async function bugPicture(c: Ctx): Promise<ActResult> {
  const st = c.staff!, f = c.body.file, key = c.key;
  if (!key) return refuse('bad_request', 'That picture came without its key. Update the app.');
  if (!(f instanceof Blob) || !f.size) return refuse('bad_request', 'Choose a picture.');
  if (f.size > PICTURE_MAX) return refuse('refused', 'Each picture must be under 5 MB.', 413);
  const bytes = new Uint8Array(await f.arrayBuffer()), kind = imageKind(bytes);
  if (!kind) return refuse('refused', 'Pictures must be PNG, JPEG or WebP images.', 422);
  const r = answer(await once<{ ok: true; picture: string }>(st.id, 'bug-picture', key, async () => {
    const name = `${key}.${kind.ext}`;
    try { await files().put(`${waiting(st.id)}/${name}`, bytes, kind.mime); } catch { return { ok: false as const, status: 503, message: 'The picture could not be saved just now. Try again in a minute.' }; }
    return { ok: true as const, picture: name };
  }));
  return { picture: r.picture } as ActResult;
}

export async function sendBugReport(c: Ctx): Promise<ActResult> {
  const st = c.staff!, b = c.body, where = str(b.screen, 200), portal = st.role === 'admin' ? 'admin' : 'staff';
  answer(await once(st.id, 'bug-report', c.key ?? null, async () => {
    const f = new FormData();
    f.set('report', JSON.stringify({ happened: str(b.happened, 4000), expected: str(b.expected, 2000), steps: [where ? `Screen in the app: ${where}` : '', str(b.steps, 3500)].filter(Boolean).join('\n'), severity: str(b.severity, 20), portal, page: '/app', context: { platform: 'phone app', title: where } }));
    for (const k of ['picture_1', 'picture_2', 'picture_3']) { const p = b[k]; if (p instanceof Blob && p.size > 0) f.append('shot', p); }
    const names = [...new Set(Array.isArray(b.pictures) ? b.pictures.filter((x): x is string => typeof x === 'string' && NAME.test(x)) : [])].slice(0, 7);
    for (const n of names) {
      const got = await files().get(`${waiting(st.id)}/${n}`);
      if (!got) return { ok: false as const, message: 'A picture is no longer here. Take it off, choose it again and send the report.' };
      f.append('shot', new Blob([Buffer.from(got.body)], { type: got.contentType }));
    }
    const r = await readBugReport(f, { origin: new URL(env.appUrl).origin, portals: ['staff', 'admin'], schema: SCHEMA_MARKER, userAgent: 'TokenRocket phone app' });
    if (!r.ok) return { ok: false as const, message: r.message, status: r.status };
    const screenshots: Array<{ path: string; mime: string; bytes: number; kind: string }> = [];
    for (const shot of r.shots) {
      const path = bugShotKey(r.report.id, shot.ext);
      try { await files().put(path, shot.bytes, shot.mime); } catch { return { ok: false as const, status: 503, message: 'The pictures could not be saved just now. Send the report again in a minute.' }; }
      screenshots.push({ path, mime: shot.mime, bytes: shot.bytes.length, kind: shot.kind });
    }
    try { await mobileDoor(st, 'staff_do', 'bug_report', { ...r.report, screenshots }); }
    catch (e) {
      // only a refusal of the report (the two codes of bug_report_create) takes the pictures away: after a lost answer the report
      // may be saved, and then it names them
      if (!(e instanceof DbError) || !['54000', '22023'].includes(e.code ?? '')) throw e;
      for (const x of screenshots) await files().delete(x.path).catch(() => undefined);
      return { ok: false as const, message: e.message };
    }
    for (const n of names) await files().delete(`${waiting(st.id)}/${n}`).catch(() => undefined);
    return { ok: true as const };
  }));
  return { message: 'Thank you. An Admin has your report. You can follow it on this page.' };
}
