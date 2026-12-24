// Which portals a person sees, and in what order: their own first (the app opens on their daily page), the website last. Pure.
type P = { id: string; role: string };
const ORDER = ['staff', 'admin', 'client', 'investor', 'public'];
export function portalsFor<T extends P>(all: T[], roles: string[]): T[] {
  return all.filter((p) => p.role === 'public' || roles.includes(p.role)).sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role));
}
