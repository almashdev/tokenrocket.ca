import 'server-only';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { safeKey, supabaseStore, type Store } from '@almash/kit/storage';
import { runPdfJobs, signedCopyHandler, type EsignDb } from '@almash/kit/esign';
import { rpc } from '@/lib/db/repo';
import type { RpcName } from '@/lib/db/types';
import { env } from '@/lib/env';

// Private documents (the signed statements of work). Production: this site's own storage
// container on the server (its address and key are set by the server). Elsewhere: a folder on disk. Files are never public: they are served by the app after a
// permission check in the database (app.client_document, app.staff_document).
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
  async delete() { /* local files are throwaway */ }
}

let store: Store | null = null;
export function files(): Store {
  if (store) return store;
  const slug = env.raw('ALMASH_BIZ'), serviceKey = env.raw('SUPABASE_SERVICE_ROLE_KEY');
  if (slug && serviceKey) store = supabaseStore({ url: `http://${slug}-storage:5000`, serviceKey, bucket: 'documents' });
  else if (env.isProd) throw new Error('storage is not configured');
  else store = new DiskStore(env.raw('LOCAL_FILES_DIR') ?? join(process.cwd(), '.data', 'files'));
  return store;
}

export const esign: EsignDb = { rpc: <T>(fn: string, args?: Record<string, unknown>) => rpc<T>(fn as RpcName, args ?? {}) };

/** The tick: the certified copy (the statement as signed, with its certificate) for every signature waiting for one. */
export async function runSignedCopies(): Promise<{ done: number }> {
  const r = await runPdfJobs(esign, { signed_copy: signedCopyHandler(esign, files()) });
  if (r.failed > 0) throw new Error(`${r.failed} signed cop${r.failed === 1 ? 'y' : 'ies'} failed`);
  return { done: r.done };
}

/** A stored PDF as a response: inline, sandboxed, never cached, never indexed. */
export async function serveDocument(f: { storage_key: string; content_type: string; filename: string | null } | null): Promise<Response> {
  if (!f) return new Response('Not found', { status: 404 });
  const got = await files().get(f.storage_key);
  if (!got) return new Response('Not found', { status: 404 });
  return pdfResponse(got.body, f.filename ?? 'document.pdf');
}
export function pdfResponse(body: Uint8Array, filename: string): Response {
  const name = filename.replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 80) || 'document.pdf';
  return new Response(Buffer.from(body), { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="${name}"`, 'cache-control': 'private, no-store',
    'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-robots-tag': 'noindex' } });
}
