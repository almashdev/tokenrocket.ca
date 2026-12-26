// What must hold on the page where a client pays: only our own scripts run, and every protection is in the answer.
const TURNSTILE = 'https://challenges.cloudflare.com';
const attr = (tag: string, name: string): string | null => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null;
};

/** The faults of a payment page, in plain words. Empty: nothing was added and nothing is missing. */
export function payPageFaults(headers: Headers, html: string): string[] {
  const out: string[] = [], csp = headers.get('content-security-policy') ?? '';
  const rule = (name: string): string[] => csp.split(';').map((x) => x.trim().split(/\s+/)).find((x) => x[0] === name)?.slice(1) ?? [];
  const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
  if (!nonce) out.push('the list of allowed scripts is missing');
  for (const s of rule('script-src')) if (s !== "'self'" && s !== `'nonce-${nonce}'` && s !== TURNSTILE) out.push(`scripts are allowed from ${s}`);
  for (const s of rule('connect-src')) if (s !== "'self'" && s !== TURNSTILE) out.push(`the page may send data to ${s}`);
  if (rule('form-action').join() !== "'self'") out.push('a form may be sent to another site');
  if (rule('frame-ancestors').join() !== "'none'") out.push('another site may show this page inside its own');
  if (!/max-age=\d{7,}/.test(headers.get('strict-transport-security') ?? '')) out.push('the browser is not told to use https only');
  if (headers.get('x-content-type-options') !== 'nosniff') out.push('nosniff is missing');
  for (const [tag] of html.matchAll(/<script\b[^>]*>/gi)) {
    const src = attr(tag, 'src');
    if (src === null) { if (attr(tag, 'nonce') !== nonce && !/^application\/(ld\+)?json$/.test(attr(tag, 'type') ?? '')) out.push('a script inside the page is not ours'); }
    else if (!src.startsWith('/_next/') && !src.startsWith(`${TURNSTILE}/`)) out.push(`a script from ${src.slice(0, 120)} is not ours`);
  }
  return [...new Set(out)];
}
