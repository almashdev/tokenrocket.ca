import { files } from '@/server/files';
import { fileStaff } from '@/server/mobile-views/staff-files';
import { mobileDoor } from '@/server/mobile-views/staff-auth';

// One version of a company document, for an Admin (the web session, or the app's 5-minute signed link). The database decides
// who may read the document; the file path comes from it.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const s = await fileStaff(req);
  if (!s || s.role !== 'admin') return new Response('Not found', { status: 404 });
  const u = new URL(req.url);
  const id = u.searchParams.get('id') ?? '';
  const n = Number(u.searchParams.get('v') ?? '0');
  if (!/^[0-9a-f-]{36}$/.test(id) || !Number.isInteger(n) || n < 1) return new Response('Not found', { status: 404 });
  const d = await mobileDoor<{ title: string; versions: Array<{ version: number; file_path: string }> }>(s, 'admin_read', 'company_documents', { id }).catch(() => null);
  const v = d?.versions.find((x) => x.version === n);
  if (!d || !v) return new Response('Not found', { status: 404 });
  const got = await files().get(v.file_path);
  if (!got) return new Response('Not found', { status: 404 });
  const name = `${d.title.replace(/[^A-Za-z0-9 _-]/g, '').trim().replace(/\s+/g, '-') || 'document'}-v${n}.pdf`;
  return new Response(Buffer.from(got.body), { headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; sandbox" } });
}
