import { appHandoff } from '@/server/mobile-views/staff-signin';

// The app's staff sign-in hand-off (REQ-094): after the hub sign-in in the phone's browser, send it back into the app.
export const dynamic = 'force-dynamic';
export const GET = (req: Request) => appHandoff(req);
