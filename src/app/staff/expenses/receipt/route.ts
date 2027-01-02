import { files } from '@/server/files';
import { fileStaff } from '@/server/mobile-views/staff-files';
import { mobileDoor } from '@/server/mobile-views/staff-auth';

// The receipt of one expense, for Finance, Admin and the person who paid it (the web session, or the app's 5-minute signed link).
// The database decides who may read it; the file path comes from it.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const s = await fileStaff(req), id = new URL(req.url).searchParams.get('id') ?? '';
  const r = s && /^[0-9a-f-]{36}$/.test(id) ? await mobileDoor<{ path: string; type: string; name: string } | null>(s, 'staff_read', 'expense_receipt', { id }).catch(() => null) : null;
  const got = r ? await files().get(r.path) : null;
  if (!r || !got) return new Response('Not found', { status: 404 });
  const name = r.name.replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 80) || 'receipt';
  return new Response(Buffer.from(got.body), { headers: { 'content-type': r.type, 'content-disposition': `inline; filename="${name}"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'; sandbox" } });
}
