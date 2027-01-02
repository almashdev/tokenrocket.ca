import 'server-only';
import { createHash } from 'node:crypto';
import { uploadObjectKey } from '@almash/kit/uploads/server';
import { imageSniff, isPdf } from '@almash/kit/security';
import { DbError, rpc } from '@/lib/db/repo';
import { FILE_MAX } from '@/features/projects/files';
import { files } from './files';
import { once, type No } from './uploads';

/** The database said no, in its own words; anything else may be a lost answer. */
const refused = (e: unknown): e is DbError => e instanceof DbError && ['P0001', '42501'].includes(e.code ?? '');
type Saved = { ok: true; name: string };
/** A file the client puts on their own project, for the website and the app (0165). The type is read from the bytes; whose project it is, how many
 *  and how often is decided in the database (app.client_file_add). The key the device made stores a retry in the same place, once. */
export async function saveProjectFile(client: string, project: string, file: unknown, key: string | null): Promise<Saved | No> {
  if (!/^[0-9a-f-]{36}$/.test(project)) return { ok: false, message: 'That project was not found.' };
  if (!(file instanceof Blob) || file.size === 0) return { ok: false, message: 'Choose a PDF, JPG or PNG file.' };
  if (file.size > FILE_MAX) return { ok: false, message: 'The file is over 20 MB. Choose a smaller one.', status: 413 };
  const bytes = new Uint8Array(await file.arrayBuffer()), pic = imageSniff(bytes);
  const [type, ext] = isPdf(bytes) ? ['application/pdf', 'pdf'] : pic.png ? ['image/png', 'png'] : pic.jpg ? ['image/jpeg', 'jpg'] : [null, ''];
  if (!type) return { ok: false, message: 'Only a PDF, JPG or PNG file can be used.' };
  try {
    return await once<Saved>(client, 'project-file', key, async () => {
      const at = uploadObjectKey(`projects/${project}`, client, key, ext);
      await files().put(at, bytes, type);
      try { return await rpc<Saved>('client_file_add', { p_client: client, p_project: project, p: { type, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), storage_key: at } }); }
      // a refusal keeps nothing; after a lost answer the file stays for the retry, which writes the same place
      catch (e) { if (!refused(e)) throw e; await files().delete(at); return { ok: false, message: e.message }; }
    });
  } catch (e) { return refused(e) ? { ok: false, message: e.message } : { ok: false, status: 503, message: 'The file could not be saved just now. Try again in a minute.' }; }
}
