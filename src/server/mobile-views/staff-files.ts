import 'server-only';
import { checkFileUrl, signFileUrl } from '@almash/kit/storage';
import { VIEWS, isDay, isView } from '@almash/kit/ledger';
import { isoDay } from '@almash/kit/time';
import { adminVersionGet } from '@almash/kit/investor';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import { investorDeps } from '../investor';
import { currentStaff } from '../staff-session';
import { refuse, type Ctx } from './index';
import { MONTH } from '@/features/portal/project-money';
import type { ActResult } from '@almash/kit/native-app/view';
import { canonicalFilePath, fileName, projectFileName } from './staff-files-logic';

// Staff and Admin files for the app (REQ-094): invoice and document PDFs, the payments CSV, the ledger exports, company
// documents, investor library versions and bug report pictures. The website routes read the staff cookie; the app has
// none, so after the app's token is checked the server hands out a 5-minute signed link to the same website route. The link
// names the staff member, the hub session and the role, and is bound to the exact path and query. The route still asks the
// database (session_ok, then app.door with the same name and params as with the cookie), so a revoked session or a
// suspended member gets nothing even inside the 5 minutes.
type St = NonNullable<Ctx['staff']>;
const UUID = /^[0-9a-f-]{36}$/;
const SID = /^[A-Za-z0-9_-]{8,128}$/;
const ROLES = ['admin', 'sales', 'delivery', 'finance'];
const secret = () => investorDeps().fileSecret;
const key = (st: St, path: string) => `staff-file|${st.id}|${st.sid}|${st.role}|${path}`;

/** An absolute https link to a staff file route, good for 5 minutes, for the staff member the app's token named. */
export async function staffFileLink(st: St, path: string): Promise<string> {
  const u = new URL(path, env.appUrl);
  const signed = new URL(await signFileUrl(secret(), 'GET', key(st, canonicalFilePath(u)), { ttlSeconds: 300, base: '/x' }), env.appUrl).searchParams;
  u.searchParams.set('st', st.id); u.searchParams.set('sid', st.sid); u.searchParams.set('r', st.role);
  for (const [k, v] of signed) u.searchParams.set(k, v);
  return u.toString();
}
/** The staff member a signed file link names, or null (no link, a changed part, past its time, or the session ended). */
export async function linkedStaff(req: Request): Promise<St | null> {
  const u = new URL(req.url), q = u.searchParams;
  const st: St = { id: q.get('st') ?? '', sid: q.get('sid') ?? '', role: q.get('r') ?? '' };
  if (!UUID.test(st.id) || !SID.test(st.sid) || !ROLES.includes(st.role)) return null;
  if (!(await checkFileUrl(secret(), 'GET', key(st, canonicalFilePath(u)), q))) return null;
  return (await rpc<boolean>('session_ok', { p_sid: st.sid, p_staff: st.id }).catch(() => false)) ? st : null;
}
/** The staff member a file route serves: the web session's, or the one the app's signed link names. */
export async function fileStaff(req: Request): Promise<St | null> {
  const s = await currentStaff();
  return s ? { id: s.id, role: s.role, sid: s.sid } : linkedStaff(req);
}

const PDF = 'application/pdf', CSV = 'text/csv';
const s = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
/** The act behind every Download button in the staff and Admin views: { kind, ... } to a signed link the app saves and shares. */
export async function staffFile(c: Ctx): Promise<ActResult> {
  const st = c.staff as St, b = c.body, kind = s(b.kind, 20), id = s(b.id, 36);
  const admin = () => { if (st.role !== 'admin') refuse('refused', 'Only an Admin can open this file.', 403); };
  const out = async (path: string, name: string, mime: string): Promise<ActResult> => ({ file: { url: await staffFileLink(st, path), name, mime } });
  switch (kind) {
    case 'invoice': if (UUID.test(id)) return out(`/staff/invoices/${id}`, fileName(s(b.name), 'invoice', 'pdf'), PDF); break;
    case 'document': if (UUID.test(id)) return out(`/staff/documents/${id}`, fileName(s(b.name), 'document', 'pdf'), PDF); break;
    case 'client_file': if (UUID.test(id)) { const f = projectFileName(s(b.name, 60)); return out(`/staff/files/${id}`, f.name, f.mime); } break;
    case 'sign_doc': if (UUID.test(id)) return out(`/api/staff/sign-doc/${id}?what=signed`, fileName(s(b.name), 'signed-document', 'pdf'), PDF); break;
    case 'payments': return out('/staff/payments/export', `tokenrocket-payments-${isoDay()}.csv`, CSV);
    case 'receipt': if (UUID.test(id)) { const t = s(b.type, 4) === 'pdf' ? 'pdf' : s(b.type, 4) === 'png' ? 'png' : 'jpg'; return out(`/staff/expenses/receipt?id=${id}`, fileName(s(b.name), 'receipt', t), t === 'pdf' ? PDF : t === 'png' ? 'image/png' : 'image/jpeg'); } break;
    case 'project_money': {
      const from = s(b.from, 7), to = s(b.to, 7);
      if (MONTH.test(from) && MONTH.test(to)) return out(`/staff/reports/export?${new URLSearchParams({ from, to })}`, `tokenrocket-projects-${from}-to-${to}.csv`, CSV);
      break;
    }
    case 'ledger': {
      const view = s(b.view, 20), fmt = s(b.format, 3) === 'pdf' ? 'pdf' : 'csv';
      if (!isView(view)) break;
      const from = s(b.from, 10), to = s(b.to, 10), account = s(b.account, 4);
      const q = new URLSearchParams({ view, format: fmt, ...(isDay(from) ? { from } : {}), ...(isDay(to) ? { to } : {}), ...(/^\d{4}$/.test(account) ? { account } : {}) });
      return out(`/staff/accounting/export?${q}`, fileName(`tokenrocket-${VIEWS[view]}${isDay(from) ? `-${from}` : ''}${isDay(to) ? `-to-${to}` : ''}`, 'ledger', fmt), fmt === 'pdf' ? PDF : CSV);
    }
    case 'company': {
      admin();
      const v = Number(s(String(b.v ?? ''), 6));
      if (UUID.test(id) && Number.isInteger(v) && v > 0) return out(`/admin/company-documents/file?${new URLSearchParams({ id, v: String(v) })}`, fileName(`${s(b.name)}-v${v}`, 'document', 'pdf'), PDF);
      break;
    }
    case 'investor': {
      admin();
      if (!UUID.test(id)) break;
      // the kit's own Admin version route answers a redirect: a 5-minute signed library link, or the deck's own https link
      const r = await adminVersionGet(investorDeps(), st.id, id);
      const loc = r.headers.get('location');
      if (!loc) return refuse('not_found', 'That version was not found.', 404);
      const u = new URL(loc, env.appUrl);
      if (u.origin !== new URL(env.appUrl).origin) return { to: u.toString() };
      return { file: { url: u.toString(), name: fileName(s(b.name), 'document', 'pdf'), mime: PDF } };
    }
  }
  return refuse('bad_request', 'That file was not found.');
}

/** Signed links to a bug report's pictures (the website's /staff/bug-reports/shot route), for the image blocks. */
export async function bugShots(st: St, id: string, count: number): Promise<string[]> {
  return Promise.all(Array.from({ length: Math.min(Math.max(count, 0), 6) }, (_, n) => staffFileLink(st, `/staff/bug-reports/shot?${new URLSearchParams({ id, n: String(n) })}`)));
}
