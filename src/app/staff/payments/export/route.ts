import { DbError } from '@/lib/db/repo';
import { isoDay, torontoAt } from '@almash/kit/time';
import { fileStaff } from '@/server/mobile-views/staff-files';
import { mobileDoor } from '@/server/mobile-views/staff-auth';

// The payments list as CSV for the books (Finance and Admin; app.door refuses anyone else). The web session, or the app's
// 5-minute signed link.
export const dynamic = 'force-dynamic';
const cell = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s; };
// the day and time in Toronto, as on the page: a payment of the last evening of a month is in that month
const moment = (v: unknown) => { const t = typeof v === 'string' ? torontoAt(v) : null; return t ? `${isoDay(v as string)} ${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}` : ''; };
export async function GET(req: Request): Promise<Response> {
  const s = await fileStaff(req);
  if (!s) return new Response('Not found', { status: 404 });
  let p: { rows: Array<Record<string, unknown>> };
  try { p = await mobileDoor(s, 'staff_read', 'payments', { limit: 200 }); } catch (e) { return new Response(e instanceof DbError ? e.message : 'Not allowed', { status: 403 }); }
  const cols = ['created_at', 'reference', 'client_name', 'kind', 'currency', 'amount_cents', 'refunded_cents', 'asset_code', 'chain', 'coin_amount', 'tx_hash', 'recorded_by', 'note'];
  const body = [cols.join(','), ...p.rows.map((r) => cols.map((c) => cell(c === 'created_at' ? moment(r[c]) : r[c])).join(','))].join('\r\n') + '\r\n';
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="tokenrocket-payments-${isoDay()}.csv"`, 'cache-control': 'private, no-store' } });
}
