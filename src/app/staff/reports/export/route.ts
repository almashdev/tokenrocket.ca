import { csvCell } from '@/lib/csv';
import { DbError } from '@/lib/db/repo';
import { MONTH, type ProjectMoney } from '@/features/portal/project-money';
import { fileStaff } from '@/server/mobile-views/staff-files';
import { mobileDoor } from '@/server/mobile-views/staff-auth';

// Money made and cost per project and month as CSV (Finance and Admin; the database refuses anyone else). The web session, or the
// app's 5-minute signed link. Amounts are plain numbers in the currency of their row.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const s = await fileStaff(req), q = new URL(req.url).searchParams, month = (k: string) => (MONTH.test(q.get(k) ?? '') ? q.get(k) : '');
  if (!s) return new Response('Not found', { status: 404 });
  let p: ProjectMoney;
  try { p = await mobileDoor<ProjectMoney>(s, 'staff_read', 'project_money', { from: month('from'), to: month('to') }); } catch (e) { return new Response(e instanceof DbError ? e.message : 'Not allowed', { status: 403 }); }
  const amount = (c: number) => (c / 100).toFixed(2);
  const body = ['month,project,name,currency,received,refunded,hst,made,cost,left', ...p.rows.map((r) => [r.month, csvCell(r.number), csvCell(r.name), r.currency.toUpperCase(), ...[r.received_cents, r.refunded_cents, r.tax_cents, r.made_cents, r.cost_cents, r.left_cents].map(amount)].join(','))].join('\r\n') + '\r\n';
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="tokenrocket-projects-${p.from}-to-${p.to}.csv"`, 'cache-control': 'private, no-store' } });
}
