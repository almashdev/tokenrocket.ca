import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { imageSniff, isPdf } from '@almash/kit/security';
import { DbError } from '@/lib/db/repo';
import { RECEIPT_MAX } from '@/features/portal/expenses';
import { files } from './files';
import type { Ctx } from './mobile-views/index';
import { mobileDoor } from './mobile-views/staff-auth';

type St = NonNullable<Ctx['staff']>;

// An expense with its receipt, or the receipt of one that has none yet, from the website form or the app. The file is a PDF or a
// picture up to 10 MB: its type is read from the bytes and its storage key is made here; the database checks who and what.
const TYPES = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png' } as const;
export async function saveExpense(st: St, name: 'expense_add' | 'expense_receipt_add', p: Record<string, unknown>, file: unknown): Promise<{ ok: true; note?: string } | { ok: false; message: string }> {
  const clean = Object.fromEntries(Object.entries(p).filter(([k]) => !k.startsWith('receipt_') && k !== 'file'));
  let path = '';
  if (file instanceof Blob && file.size > 0) {
    if (file.size > RECEIPT_MAX) return { ok: false, message: 'The receipt is over 10 MB. Choose a smaller file.' };
    const bytes = new Uint8Array(await file.arrayBuffer()), pic = imageSniff(bytes);
    const ext = isPdf(bytes) ? 'pdf' : pic.jpg ? 'jpg' : pic.png ? 'png' : null;
    if (!ext) return { ok: false, message: 'The receipt must be a PDF, a JPG or a PNG.' };
    path = `expenses/${randomUUID()}.${ext}`;
    try { await files().put(path, bytes, TYPES[ext]); } catch { return { ok: false, message: 'The receipt could not be saved just now. Try again in a minute.' }; }
    const given = 'name' in file && typeof file.name === 'string' ? file.name.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').trim().slice(-120) : '';
    Object.assign(clean, { receipt_path: path, receipt_name: given || `receipt.${ext}`, receipt_type: TYPES[ext], receipt_sha256: createHash('sha256').update(bytes).digest('hex') });
  }
  try { return { ok: true, note: (await mobileDoor<{ note?: string }>(st, 'staff_do', name, clean)).note }; }
  catch (e) {
    if (path) await files().delete(path).catch(() => undefined);   // nothing was written, so nothing keeps the file
    return { ok: false, message: e instanceof DbError ? e.message : 'That did not work. Try again.' };
  }
}
