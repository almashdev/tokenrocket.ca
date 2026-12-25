import { env } from '@/lib/env';
import { currentStaff } from '@/server/staff-session';
import { saveCompanyDocument } from '@/server/company-documents';

// An Admin adds a company document (no id) or a new version of one (with its id). The checks (a PDF up to 20 MB, the type read
// from the first bytes, the storage key made on the server) live in src/server/company-documents.ts, shared with the app. The
// browser form posts here and is sent back to the page with a plain-words result.
export const dynamic = 'force-dynamic';
const back = (req: Request, path: string, q: Record<string, string>): Response => {
  const u = new URL(path, env.appUrl);
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v.slice(0, 300));
  return Response.redirect(u, 303);
};
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff();
  if (!s || s.role !== 'admin') return new Response('Not found', { status: 404 });
  const form = await req.formData().catch(() => null);
  const id = String(form?.get('id') ?? '');
  const page = /^[0-9a-f-]{36}$/.test(id) ? `/admin/company-documents/${id}` : '/admin/company-documents';
  const g = (k: string) => String(form?.get(k) ?? '');
  const out = await saveCompanyDocument(s.id, page === '/admin/company-documents' ? { title: g('title'), kind: g('kind'), notes: g('notes') } : { id, note: g('note') }, form?.get('file'));
  return back(req, page, out.ok ? { done: '1' } : { error: out.message });
}
