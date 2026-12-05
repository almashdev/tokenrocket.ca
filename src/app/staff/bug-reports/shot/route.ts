import { currentStaff, door } from '@/server/staff-session';
import { files } from '@/server/files';

// One picture of a bug report: the reporter or an Admin only (the database decides who may read the report).
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  if (!(await currentStaff())) return new Response('Not found', { status: 404 });
  const u = new URL(req.url);
  const n = Number(u.searchParams.get('n') ?? '0');
  const id = u.searchParams.get('id') ?? '';
  if (!/^[0-9a-f-]{36}$/.test(id) || !Number.isInteger(n) || n < 0 || n > 5) return new Response('Not found', { status: 404 });
  const rep = await door<{ screenshots?: Array<{ path: string; mime: string }> }>('staff_read', 'bug_reports', { id }).catch(() => null);
  const shot = rep?.screenshots?.[n];
  if (!shot) return new Response('Not found', { status: 404 });
  const got = await files().get(shot.path);
  if (!got) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(got.body), { headers: { 'content-type': shot.mime, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; sandbox" } });
}
