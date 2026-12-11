import type { Block } from '@almash/kit/native-app/view';

// Chart data from the server (src/server/mobile-views/admin-build-health.ts): a list block whose item ids start with
// bar:, spark: or part:. Pure, so it is tested without the app.
export type Tone = 'ok' | 'warn' | 'bad' | 'accent';
export interface Point { label: string; value: number; tone: Tone; detail?: string }
export interface Chart { kind: 'bar' | 'spark' | 'part'; title: string; points: Point[]; max: number }

export function charts(blocks: Block[]): Chart[] {
  const out: Chart[] = [];
  for (const b of blocks) {
    if (b.t !== 'list' || !b.items.length) continue;
    const kind = /^(bar|spark|part):/.exec(b.items[0]!.id)?.[1] as Chart['kind'] | undefined;
    if (!kind) continue;
    const points = b.items.map((i) => ({ label: i.title, value: Math.max(0, Number.parseFloat(i.trailing ?? '0') || 0), tone: (i.badge?.tone ?? 'accent') as Tone, detail: i.detail }));
    out.push({ kind, title: b.title ?? '', points, max: Math.max(1, ...points.map((p) => p.value)) });
  }
  return out;
}
/** Width of a bar as a share of the longest, never invisible when the value is above zero. */
export const share = (value: number, max: number): number => (value <= 0 ? 0 : Math.max(0.03, Math.min(1, value / max)));
/** Shares of a whole for a split bar; all zero gives all zero. */
export function wholes(points: Point[]): number[] { const t = points.reduce((n, p) => n + p.value, 0); return points.map((p) => (t ? p.value / t : 0)); }
