import { DbError } from '@/lib/db/repo';
import { door } from '@/server/staff-session';

// The payments list as CSV for the books (Finance and Admin; app.door refuses anyone else).
export const dynamic = 'force-dynamic';
const cell = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s; };
export async function GET(): Promise<Response> {
  let p: { rows: Array<Record<string, unknown>> };
  try { p = await door('staff_read', 'payments', { limit: 200 }); } catch (e) { return new Response(e instanceof DbError ? e.message : 'Not allowed', { status: 403 }); }
  const cols = ['created_at', 'reference', 'client_name', 'kind', 'currency', 'amount_cents', 'refunded_cents', 'asset_code', 'chain', 'coin_amount', 'tx_hash', 'recorded_by', 'note'];
  const body = [cols.join(','), ...p.rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n') + '\r\n';
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="tokenrocket-payments-${new Date().toISOString().slice(0, 10)}.csv"`, 'cache-control': 'private, no-store' } });
}
