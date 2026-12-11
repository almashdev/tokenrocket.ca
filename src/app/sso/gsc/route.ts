import { gscConfirmPage, gscToGoogle } from '@/server/mobile-views/gsc-app';

// The app's Search Console hand-off (REQ-094). GET shows a confirm page (a link alone never starts anything); the person taps
// the button, which POSTs from this site, and only then the state cookie is set and Google's screen opens.
export const dynamic = 'force-dynamic';
export const GET = (req: Request) => gscConfirmPage(req);
export const POST = (req: Request) => gscToGoogle(req);
