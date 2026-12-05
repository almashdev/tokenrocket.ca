import { createHash, randomUUID } from 'node:crypto';
import { currentStaff, doorAction } from '@/server/staff-session';
import { files } from '@/server/files';

// An Admin adds a company document (no id) or a new version of one (with its id). The file must be a PDF of up to 20 MB: the type
// is read from the first bytes, the storage key is made here, and the database checks the rest. The browser form posts here and is
// sent back to the page with a plain-words result.
export const dynamic = 'force-dynamic';
const MAX = 20 * 1024 * 1024;
const back = (req: Request, path: string, q: Record<string, string>): Response => {
  const u = new URL(path, new URL(req.url).origin);
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v.slice(0, 300));
  return Response.redirect(u, 303);
};
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff();
  if (!s || s.role !== 'admin') return new Response('Not found', { status: 404 });
  const form = await req.formData().catch(() => null);
  const id = String(form?.get('id') ?? '');
  const page = /^[0-9a-f-]{36}$/.test(id) ? `/admin/company-documents/${id}` : '/admin/company-documents';
  const file = form?.get('file');
  if (!(file instanceof File) || file.size === 0) return back(req, page, { error: 'Choose a PDF file to upload.' });
  if (file.size > MAX) return back(req, page, { error: 'The file is over 20 MB. Choose a smaller PDF.' });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') return back(req, page, { error: 'Only PDF files can be uploaded.' });
  const path = `company-documents/${randomUUID()}.pdf`;
  try { await files().put(path, bytes, 'application/pdf'); } catch { return back(req, page, { error: 'The file could not be saved just now. Try again in a minute.' }); }
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const common = { file_path: path, bytes: bytes.length, sha256 };
  const out = page !== '/admin/company-documents'
    ? await doorAction('admin_do', 'company_document_version_add', { id, note: String(form?.get('note') ?? ''), ...common })
    : await doorAction('admin_do', 'company_document_add', { title: String(form?.get('title') ?? ''), kind: String(form?.get('kind') ?? ''), notes: String(form?.get('notes') ?? ''), ...common });
  return back(req, page, out.ok ? { done: '1' } : { error: out.message });
}
