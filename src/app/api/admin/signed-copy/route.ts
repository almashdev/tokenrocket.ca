import { safeNext } from '@almash/kit/security';
import { env } from '@/lib/env';
import { currentStaff } from '@/server/staff-session';
import { saveSignedCopy } from '@/server/signed-copy';

// The form "The client signed it another way" on a proposal and on a project (src/features/proposal/SignedElsewhere.tsx). The browser is
// sent back to the page with a plain-words result.
export const dynamic = 'force-dynamic';
export async function POST(req: Request): Promise<Response> {
  const s = await currentStaff();
  if (!s || s.role !== 'admin') return new Response('Not found', { status: 404 });
  const form = await req.formData().catch(() => null);
  const g = (k: string) => String(form?.get(k) ?? '');
  const out = await saveSignedCopy(s.id, { proposal_id: g('proposal_id'), signed_on: g('signed_on'), why: g('why') }, form?.get('file'));
  const u = new URL(safeNext(g('back'), '/staff/projects'), env.appUrl);
  if (out.ok) u.searchParams.set('done', '1'); else u.searchParams.set('error', out.message.slice(0, 300));
  return Response.redirect(u, 303);
}
