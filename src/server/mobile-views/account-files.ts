import 'server-only';
import { checkFileUrl, signFileUrl } from '@almash/kit/storage';
import { env } from '@/lib/env';
import { investorDeps } from '../investor';
import { currentClient, type Reader } from '../client-session';

// The client's own files (invoice PDF, signed documents, the calendar file, the Wallet pass) for the app (REQ-094). The
// web pages read the session cookie; the app has none, so after the app's token is checked the server hands out a
// 5-minute signed link that names the client, the kind and the file. The file route still asks the database whether the
// file is that client's own (the same call as with the cookie).
export type FileKind = 'invoice' | 'document' | 'file' | 'calendar' | 'wallet' | 'statement';
const PATHS: Record<FileKind, (id: string) => string> = {
  invoice: (id) => `/account/invoices/${id}`, document: (id) => `/account/documents/${id}`, file: (id) => `/account/files/${id}`,
  calendar: (id) => `/account/projects/${id}/calendar`, wallet: (id) => `/account/projects/${id}/wallet`,
  statement: () => '/account/statement'
};
const secret = () => investorDeps().fileSecret;
const key = (kind: FileKind, c: Reader, id: string) => (c.view ? `client-file/${kind}/view/${c.view.view}/${c.view.staff}/${id}` : `client-file/${kind}/${c.id}/${id}`);
export const isFileKind = (k: unknown): k is FileKind => typeof k === 'string' && k in PATHS;

/** An absolute https link to the file, good for 5 minutes, for the client the app's token named. */
export async function clientFileLink(kind: FileKind, client: Reader, id: string): Promise<string> {
  const q = new URL(await signFileUrl(secret(), 'GET', key(kind, client, id), { ttlSeconds: 300, base: '/x' }), env.appUrl).searchParams;
  q.set('c', client.view?.view ?? client.id);
  if (client.view) q.set('v', client.view.staff);   // an Admin who views the account: the database checks that view again
  return `${env.appUrl}${PATHS[kind](id)}?${q}`;
}
/** The client a signed file link names, or null (no link, a changed part or past its time). */
export async function clientOfFileLink(req: Request, kind: FileKind, id: string): Promise<Reader | null> {
  const q = new URL(req.url).searchParams, c = q.get('c') ?? '', staff = q.get('v');
  if (!/^[0-9a-f-]{36}$/.test(c) || !/^[0-9a-f-]{36}$/.test(id) || (staff !== null && !/^[0-9a-f-]{36}$/.test(staff))) return null;
  const who: Reader = staff ? { id: c, view: { view: c, staff } } : { id: c };
  return (await checkFileUrl(secret(), 'GET', key(kind, who, id), q)) ? who : null;
}
/** The client a file route serves: the web session's, or the one the app's signed link names. */
export async function fileClient(req: Request, kind: FileKind, id: string): Promise<Reader | null> {
  return (await currentClient()) ?? clientOfFileLink(req, kind, id);
}
