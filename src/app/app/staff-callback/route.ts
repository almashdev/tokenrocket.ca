// The staff sign-in callback (https://tokenrocket.ca/app/staff-callback?code=...). On a phone with the app this link opens
// the app (iOS universal link, Android App Link) and this page never loads. This page is only the fallback for a phone
// without the app: it keeps the one-time code out of referrers and caches, loads nothing, and is not indexable.
export const dynamic = 'force-dynamic';

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Open the TokenRocket app</title></head><body style="font-family:system-ui;background:#0A0A0A;color:#F4F3F7;padding:24px"><h1 style="font-size:22px">Open the TokenRocket app to finish signing in</h1><p>This link finishes a sign-in that started in the TokenRocket app. Install or update the app on this phone, then sign in again from the app.</p><p><a style="color:#F4F3F7" href="/sign-in">Sign in on the website instead</a></p></body></html>`;

export const GET = (): Response => new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
