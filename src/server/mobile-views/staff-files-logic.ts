// Pure parts of the staff file links (REQ-094), so node --test covers them: the path a signature covers and a safe file name.
const AUTH = ['st', 'sid', 'r', 'exp', 'sig', 'fn'];

/** The path and query a signed link covers, without the signature's own parts, in one fixed order. */
export function canonicalFilePath(u: URL): string {
  const q = new URLSearchParams([...u.searchParams].filter(([k]) => !AUTH.includes(k)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  const s = q.toString();
  return `${u.pathname}${s ? `?${s}` : ''}`;
}
/** A client's file (0163) by the name we gave it, and its type from that name. */
export function projectFileName(name: string): { name: string; mime: string } {
  const ext = /\.(pdf|png|jpg)$/.exec(name)?.[1] ?? 'pdf';
  return { name: fileName(name, 'file', ext), mime: { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg' }[ext]! };
}
/** A file name the phone can keep: letters, digits, dot, dash and underscore only, with the given extension. */
export function fileName(base: string, fallback: string, ext: string): string {
  const b = base.replace(/\.[A-Za-z0-9]{2,4}$/, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 80).toLowerCase();
  return `${b || fallback}.${ext}`;
}
