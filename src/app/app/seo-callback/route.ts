import { callbackPage } from '@/lib/native/callback-page';

// Where the app's Search Console connection comes back (https://tokenrocket.ca/app/seo-callback?code=...): the app opens it; this
// page is the fallback.
export const dynamic = 'force-dynamic';
export const GET = (req: Request): Response => callbackPage(req, { scheme: 'seo-callback', title: 'Open the TokenRocket app to finish connecting Search Console', lead: 'Google answered. One tap takes you back to the app.',
  again: 'Nothing happens? Open the app on this phone and press Connect again.', web: '/admin/seo', webLabel: 'Connect on the website instead' });
