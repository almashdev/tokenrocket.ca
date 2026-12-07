import { appHandoff, confirmPage } from '@/server/mobile-views/staff-signin';

// The app's staff sign-in hand-off (REQ-094). GET shows a confirm page (so a link alone can never mint a code or sign the
// website out); the person taps the button, which POSTs from this site, and only then the code goes to the app.
export const dynamic = 'force-dynamic';
export const GET = (req: Request) => confirmPage(req);
export const POST = (req: Request) => appHandoff(req);
