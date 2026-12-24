import { callbackPage } from '@/lib/native/callback-page';

// Where the app's Almash sign-in for clients comes back (https://tokenrocket.ca/app/account-callback?code=...): the app opens
// it; this page is the fallback.
export const dynamic = 'force-dynamic';
export const GET = (req: Request): Response => callbackPage(req, { scheme: 'account-callback', title: 'Open the TokenRocket app to finish signing in', lead: 'One tap takes you back to the app.',
  again: 'Nothing happens? Install or update the app on this phone, then sign in again from the app.', web: '/account/sign-in', webLabel: 'Sign in on the website instead' });
