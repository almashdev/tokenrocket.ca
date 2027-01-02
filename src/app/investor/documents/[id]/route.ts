import { documentGet } from '@almash/kit/investor';
import { investorDeps, investorFileUrl, investorView, type InvestorFile } from '@/server/investor';
import { currentView } from '@/server/view-as';

// A library document: the database checks the investor's session, then a 5-minute signed link (or the deck's link).
export const dynamic = 'force-dynamic';
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params, v = await currentView();
  if (v) {   // an Admin who views the portal: the same file, and the investor's notice stays unread
    const f = v.live && /^[0-9a-f-]{36}$/.test(id) ? await investorView<InvestorFile | null>(v, 'investor_file', id).catch(() => null) : null;
    const to = f ? await investorFileUrl(f) : null;
    return to ? new Response(null, { status: 303, headers: { location: to, 'cache-control': 'no-store' } }) : new Response('Not found', { status: 404 });
  }
  return documentGet(investorDeps(), req, id);
}
