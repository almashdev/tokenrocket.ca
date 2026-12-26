import 'server-only';
import { after } from 'next/server';
import { crossSiteWriteRefused } from '@almash/kit/security';
import type { SignMail } from '@almash/kit/sign-docs';
import { createSignDocs } from '@almash/kit/sign-docs/server';
import { DbError, rpc } from '@/lib/db/repo';
import type { RpcName } from '@/lib/db/types';
import { env } from '@/lib/env';
import { queueDocumentEmail } from './email-pipeline';
import { files } from './files';
import { clientIp } from './request';

/** An address that bounced gets nothing, and staff are told so at once: the answer is false. */
async function mail(m: SignMail & { url: string }): Promise<boolean> {
  try { return await queueDocumentEmail(m.code, m.to, { ...m.vars, url: m.url }, m.dedupe, { id: /[0-9a-f-]{36}$/.exec(m.url)?.[0], number: m.vars.number, title: m.vars.title }); }
  catch (e) { console.error(`email ${m.code} was not queued: ${e instanceof Error ? e.name : 'error'}`); return false; }
}
/** A sentence of the database for the person; everything else that goes wrong has the code 'friendly' (src/lib/db/repo.ts). */
export const isRefusal = (e: unknown): e is DbError => e instanceof DbError && ['42501', '22023', 'P0001', 'P0002'].includes(e.code ?? '');

// Documents to sign (kit sign-docs, REQ-112). The database decides who sees what; the kit moves the PDFs, makes the signed
// copy and answers the requests. The staff pages are at /staff/to-sign: /staff/documents/<id> is the file of a project.
export const signDocs = createSignDocs<{ id: string }>({
  door: (staff, kind, name, p) => rpc('door', { p_staff: staff.id, p_aal: 'aal2', p_call: kind, p_name: name, p }),
  // rpc() writes a list as jsonb; the lists of ids here are database arrays
  rpc: (fn, args) => rpc(fn as RpcName, Object.fromEntries(Object.entries(args).map(([k, v]) => [k, Array.isArray(v) ? `{${v.join(',')}}` : v]))),
  store: () => files(),
  mail,
  isRefusal,
  origin: () => env.appUrl,
  // the proxy refuses a write from another website first; this one stays for a route that is ever left out of it
  crossSite: (req) => { const u = new URL(req.url); return crossSiteWriteRefused(req.method, `${u.protocol}//${req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? u.host}${u.pathname}`, req.headers.get('origin'), req.headers.get('sec-fetch-site'), []); },
  clientIp,
  salt: env.rateSalt,
  timeZone: 'America/Toronto',
  base: '/staff/to-sign',
  later: (work) => after(work)
});
