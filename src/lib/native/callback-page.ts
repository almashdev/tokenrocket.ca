// The page behind the app's callback links (https://tokenrocket.ca/app/staff-callback and /app/seo-callback). On a phone that
// has checked the app's link file, the link opens the app and this page never loads. It does load when the phone stays in the
// browser: the browser came from this same site (an iPhone keeps such links in Safari), the link files are not live yet, or
// the app is not installed. So it carries one button that hands the same answer to the app by the app's own scheme. That is
// safe: a code is good once, for two minutes, and only with the secret the app kept, which never goes through the browser.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export function callbackPage(req: Request, o: { scheme: string; title: string; lead: string; again: string; web: string; webLabel: string }): Response {
  const q = new URL(req.url).searchParams, keep = new URLSearchParams();
  for (const [k, re] of [['code', /^[\x21-\x7e]{1,2000}$/], ['state', /^[A-Za-z0-9_-]{10,64}$/], ['problem', /^[a-z_]{1,20}$/], ['error', /^[a-z_]{1,20}$/]] as const) { const v = q.get(k); if (v && re.test(v)) keep.set(k, v); }
  const open = keep.size ? `<p><a style="display:inline-block;font-size:18px;padding:14px 20px;border-radius:12px;background:#DC2626;color:#FFFFFF;text-decoration:none" href="${esc(`tokenrocket://${o.scheme}?${keep}`)}">Open the app</a></p>` : '';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Open the TokenRocket app</title></head><body style="font-family:system-ui;background:#020408;color:#FAFAFA;padding:24px"><h1 style="font-size:22px">${esc(o.title)}</h1><p>${esc(o.lead)}</p>${open}<p>${esc(o.again)}</p><p><a style="color:#FAFAFA" href="${esc(o.web)}">${esc(o.webLabel)}</a></p></body></html>`;
  return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
}
