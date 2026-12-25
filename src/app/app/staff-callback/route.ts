import { callbackPage } from '@/lib/native/callback-page';

// The staff sign-in callback (https://tokenrocket.ca/app/staff-callback?code=...): the app opens it; this page is the fallback.
export const dynamic = 'force-dynamic';
export const GET = (req: Request): Response => callbackPage(req, { scheme: 'staff-callback', title: 'Open the TokenRocket app to finish signing in', lead: 'You are signed in. One tap takes you back to the app.',
  again: 'Nothing happens? Install or update the app on this phone, then sign in again from the app.', web: '/sign-in', webLabel: 'Sign in on the website instead' });
