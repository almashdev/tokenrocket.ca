import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { DbError, rpc } from '@/lib/db/repo';
import { files } from './files';

// An Admin adds a company document (no id) or a new version of one (with its id), from the website form or the app. The file
// must be a PDF of up to 20 MB: the type is read from the first bytes, the storage key is made here, and the database (app.door,
// admin_do) checks the rest. One implementation for both callers.
export const COMPANY_DOC_MAX = 20 * 1024 * 1024;
export type CompanyDocUpload = { id?: string; title?: string; kind?: string; notes?: string; note?: string };
export async function saveCompanyDocument(staff: string, f: CompanyDocUpload, file: unknown): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!(file instanceof Blob) || file.size === 0) return { ok: false, message: 'Choose a PDF file to upload.' };
  if (file.size > COMPANY_DOC_MAX) return { ok: false, message: 'The file is over 20 MB. Choose a smaller PDF.' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') return { ok: false, message: 'Only PDF files can be uploaded.' };
  const path = `company-documents/${randomUUID()}.pdf`;
  try { await files().put(path, bytes, 'application/pdf'); } catch { return { ok: false, message: 'The file could not be saved just now. Try again in a minute.' }; }
  const common = { file_path: path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
  const p = f.id && /^[0-9a-f-]{36}$/.test(f.id)
    ? { name: 'company_document_version_add', p: { id: f.id, note: f.note ?? '', ...common } }
    : { name: 'company_document_add', p: { title: f.title ?? '', kind: f.kind ?? '', notes: f.notes ?? '', ...common } };
  try { await rpc('door', { p_staff: staff, p_aal: 'aal2', p_call: 'admin_do', p_name: p.name, p: p.p }); return { ok: true }; }
  catch (e) { return { ok: false, message: e instanceof DbError ? e.message : 'That did not work. Try again.' }; }
}
