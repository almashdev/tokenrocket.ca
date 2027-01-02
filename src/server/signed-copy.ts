import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { DbError, rpc } from '@/lib/db/repo';
import { files } from './files';
import { kickEmail } from './email-pipeline';

// A statement of work the client signed on paper or in another service, from the website form or the app: an Admin adds the signed PDF
// (up to 20 MB, the type read from the first bytes, the key made here) and the database marks the project as signed.
const MAX = 20 * 1024 * 1024;
export async function saveSignedCopy(staff: string, f: { proposal_id: string; signed_on: string; why: string }, file: unknown): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!(file instanceof Blob) || file.size === 0) return { ok: false, message: 'Choose the signed copy, a PDF.' };
  if (file.size > MAX) return { ok: false, message: 'The file is over 20 MB. Choose a smaller PDF.' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') return { ok: false, message: 'The signed copy has to be a PDF.' };
  const key = `signed-copies/${randomUUID()}.pdf`;
  try { await files().put(key, bytes, 'application/pdf'); } catch { return { ok: false, message: 'The file could not be saved just now. Try again in a minute.' }; }
  try { await rpc('door', { p_staff: staff, p_aal: 'aal2', p_call: 'admin_do', p_name: 'sow_signed_outside', p: { ...f, storage_key: key, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length } }); }
  catch (e) { await files().delete(key).catch(() => undefined); return { ok: false, message: e instanceof DbError ? e.message : 'That did not work. Try again.' }; }
  await kickEmail().catch(() => undefined);
  return { ok: true };
}
