// Pure route helpers (no React Native import, so they run under node --test).
/** "/staff/leads?tab=mine" to its path and query. Pure. */
export function split(to: string): { path: string; query: string } {
  const i = to.indexOf('?');
  return i < 0 ? { path: to, query: '' } : { path: to.slice(0, i), query: to.slice(i + 1) };
}
/** A path of the app that is safe to open from outside (a link, a tapped alert), or null. */
export function safePath(to: unknown): string | null {
  return typeof to === 'string' && /^\/(?!\/)[^\\\s]*$/.test(to) && to.length <= 2500 ? to : null;
}
/** The screens a link opens: the portals, with the link's own page on top (its query stays with it). The home address and the
 *  app's start address open the portals alone. */
export function linkState(link: string): { routes: Array<{ name: 'Portals' } | { name: 'View'; params: { path: string } }> } {
  const path = safePath(`/${link.replace(/^\/+/, '')}`);
  const bare = path?.split(/[?#]/)[0];
  return { routes: [{ name: 'Portals' }, ...(path && bare !== '/' && bare !== '/app' ? [{ name: 'View' as const, params: { path } }] : [])] };
}
