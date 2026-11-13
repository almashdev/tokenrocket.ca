import { appPathOf } from '@/lib/native/shell';
import { currentStaff } from '@/server/staff-session';

// The store app's start address (apps/tokenrocket/capacitor.config.ts opens https://tokenrocket.ca/app): a signed-in
// staff member goes to the portal, anyone else to the home page. `?to=` (a path of this site only) opens a tapped alert's
// page. Client accounts arrive with R2; their portal is added here then.
export const dynamic = 'force-dynamic';

export async function GET(req: Request): Promise<Response> {
  const to = appPathOf(new URL(req.url).searchParams.get('to'));
  const staff = await currentStaff().catch(() => null);
  const where = to && to !== '/app' && !to.startsWith('/app?') ? to : staff ? '/staff' : '/';
  return new Response(null, { status: 303, headers: { location: where, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
