// A person's own domain (REQ-115) shows their personal page and nothing else. Read by proxy.ts for every request. Pure.
export const DOMAIN = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
/** The visitor's host when it is a real domain that is not the site's own (nor under it), without its port; else null. */
export function guestHost(seen: string, appUrl: string): string | null {
  const host = seen.split(',')[0]!.trim().toLowerCase().replace(/:\d+$/, ''), own = new URL(appUrl).hostname.replace(/^www\./, '');
  return !DOMAIN.test(host) || host === own || host.endsWith(`.${own}`) ? null : host;
}
/** What a guest host is answered: its page at "/" (rewritten to /p/<host>, which may come back through the proxy), the files and
 *  calls that page makes, and the site itself for the rest. */
export function guestRoute(path: string, host: string): 'page' | 'pass' | 'site' {
  if (path === '/') return 'page';
  return path === `/p/${host}` || /^\/(api|internal|_next|images|og|healthz)(\/|$)/.test(path) || /^\/p\/[a-z0-9-]+\/photo$/.test(path) ? 'pass' : 'site';
}
