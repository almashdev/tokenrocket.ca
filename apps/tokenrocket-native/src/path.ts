// Pure route helpers (no React Native import, so they run under node --test).
/** "/staff/leads?tab=mine" to its path and query. Pure. */
export function split(to: string): { path: string; query: string } {
  const i = to.indexOf('?');
  return i < 0 ? { path: to, query: '' } : { path: to.slice(0, i), query: to.slice(i + 1) };
}
