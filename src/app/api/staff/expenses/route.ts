import { env } from '@/lib/env';
import { currentStaff } from '@/server/staff-session';
import { saveExpense } from '@/server/expense-receipts';

// A staff member adds an expense (no id) or the receipt of one (with its id). The checks live in src/server/expense-receipts.ts and the
// database, shared with the app. The browser form posts here and is sent back to the page with a plain-words result.
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff();
  if (!s) return new Response('Not found', { status: 404 });
  const form = await req.formData().catch(() => null), p: Record<string, unknown> = {};
  for (const [k, v] of form?.entries() ?? []) if (typeof v === 'string') p[k] = v;
  const r = await saveExpense({ id: s.id, role: s.role, sid: s.sid }, p.id ? 'expense_receipt_add' : 'expense_add', p, form?.get('file'));
  const u = new URL('/staff/expenses', env.appUrl);
  if (typeof p.id === 'string') u.searchParams.set('on', p.id.slice(0, 36));
  if (r.ok) { u.searchParams.set('done', '1'); if (r.note) u.searchParams.set('note', r.note); } else u.searchParams.set('error', r.message.slice(0, 300));
  return Response.redirect(u, 303);
}
