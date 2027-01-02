import 'server-only';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { safeKey, type Store } from '@almash/kit/storage';
import { runPdfJobs, signedCopyHandler, type EsignDb } from '@almash/kit/esign';
import { rpc } from '@/lib/db/repo';
import type { RpcName } from '@/lib/db/types';
import { env } from '@/lib/env';

// Private documents (the signed statements of work): a folder on disk. On the server it is LOCAL_FILES_DIR, a folder of this
// site outside its container (every release keeps it, the nightly backup holds it), and production refuses to start keeping
// files without it. Files are never public: they are served by the app after a permission check in the database
// (app.client_document, app.staff_document).
class DiskStore implements Store {
  constructor(private readonly root: string) {}
  async put(key: string, body: Uint8Array, contentType: string) {
    const p = join(this.root, safeKey(key));
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, body); await writeFile(`${p}.type`, contentType);
  }
  async get(key: string) {
    try { const p = join(this.root, safeKey(key)); return { body: new Uint8Array(await readFile(p)), contentType: (await readFile(`${p}.type`, 'utf8')).trim() }; } catch { return null; }
  }
  async delete(key: string) { const p = join(this.root, safeKey(key)); await rm(p, { force: true }); await rm(`${p}.type`, { force: true }); }
}

let store: Store | null = null;
export function files(): Store {
  if (store) return store;
  const dir = env.raw('LOCAL_FILES_DIR');
  if (!dir && env.isProd) throw new Error('storage is not configured');
  store = new DiskStore(dir ?? join(process.cwd(), '.data', 'files'));
  return store;
}

export const esign: EsignDb = { rpc: <T>(fn: string, args?: Record<string, unknown>) => rpc<T>(fn as RpcName, args ?? {}) };

/** The tick: the certified copy (the statement as signed, with its certificate) for every signature waiting for one. */
export async function runSignedCopies(): Promise<{ done: number }> {
  const r = await runPdfJobs(esign, { signed_copy: signedCopyHandler(esign, files()) });
  if (r.failed > 0) throw new Error(`${r.failed} signed cop${r.failed === 1 ? 'y' : 'ies'} failed`);
  return { done: r.done };
}

/** The tick: pictures of a bug report nobody sent leave the store after 8 days, the file first and then its record. */
export async function dropBugPictures(): Promise<number> {
  const old = await rpc<Array<{ path: string }>>('bug_pictures_old');
  for (const x of old) await files().delete(x.path);
  return old.length ? rpc<number>('bug_pictures_gone', { p: old }) : 0;
}

/** A file a client put on a project (0163), a PDF or a picture: shown in the browser, sandboxed, never cached, never indexed. */
export async function serveProjectFile(f: { storage_key: string; content_type: string; filename: string } | null): Promise<Response> {
  const got = f ? await files().get(f.storage_key) : null;
  return got ? pdfResponse(got.body, f!.filename, f!.content_type) : new Response('Not found', { status: 404 });
}

/** The tick: files of projects that ended long ago (the Setting, off at first) and of deleted accounts. The file leaves the store first, then its record says so. */
export async function dropProjectFiles(): Promise<number> {
  const due = await rpc<Array<{ id: string; storage_key: string }>>('project_files_due');
  for (const x of due) await files().delete(x.storage_key);
  return due.length ? rpc<number>('project_files_gone', { p: due }) : 0;
}

/** A stored PDF as a response: inline, sandboxed, never cached, never indexed. */
export async function serveDocument(f: { storage_key: string; content_type: string; filename: string | null } | null): Promise<Response> {
  if (!f) return new Response('Not found', { status: 404 });
  const got = await files().get(f.storage_key);
  if (!got) return new Response('Not found', { status: 404 });
  return pdfResponse(got.body, f.filename ?? 'document.pdf');
}
export function pdfResponse(body: Uint8Array, filename: string, type = 'application/pdf'): Response {
  const name = filename.replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 80) || 'document.pdf';
  return new Response(Buffer.from(body), { headers: { 'content-type': type, 'content-disposition': `inline; filename="${name}"`, 'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-robots-tag': 'noindex' } });
}
