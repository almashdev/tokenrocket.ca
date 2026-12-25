import { formatUnits } from '../../lib/crypto/amount.ts'
import { longDate } from '../../lib/money.ts'

// Weekly results reports: how a figure reads, how it changed and its line over the weeks. Pure, shared by the website, the
// app's view documents and the public case studies. Values are decimal text from the database and stay exact.
export interface Figure { id: string; label: string; value: string; unit: string; source_url: string | null; source_note: string | null }
export interface Report { id: string; week_start: string; status: string; summary: string; next_steps: string; published_at: string | null; figures: Figure[]; corrections: Array<{ note: string; at: string }> }
export interface ProjectReports { id: string; number: string; project_name: string; status: string; reports: Report[] }

const SCALE = 6
const units = (v: string): bigint => { const neg = v.startsWith('-'), [w, f = ''] = v.replace('-', '').split('.'); const n = BigInt(w! + f.padEnd(SCALE, '0').slice(0, SCALE)); return neg ? -n : n }
/** "1234567.5" as "1,234,567.5". */
export const numText = (v: string): string => { const [w, f] = v.split('.'); return w!.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f ? `.${f}` : '') }
const isPercent = (u: string) => /^(%|percent|per cent)$/i.test(u.trim())
export const figureText = (f: Pick<Figure, 'value' | 'unit'>): string => (f.unit.trim() === '%' ? `${numText(f.value)}%` : `${numText(f.value)} ${f.unit}`)
const same = (a: Figure, b: Figure) => a.label.toLowerCase() === b.label.toLowerCase() && a.unit.toLowerCase() === b.unit.toLowerCase()
const DAY = 86_400_000
const day = (d: string) => Date.parse(`${d.slice(0, 10)}T12:00:00Z`)

/** The report before this one that has the same figure (same name and unit), or null. Reports come newest first. */
export function before(reports: Report[], at: number, f: Figure): { figure: Figure; week: string } | null {
  for (let i = at + 1; i < reports.length; i++) { const x = reports[i]!.figures.find((g) => same(f, g)); if (x) return { figure: x, week: reports[i]!.week_start } }
  return null
}
/** The change since then in words: "Up 40 (3.2%) since last week". Says nothing about good or bad: that depends on the figure. */
export function changeText(reports: Report[], at: number, f: Figure): string {
  const b = before(reports, at, f)
  if (!b) return 'First week of this figure'
  const now = units(f.value), was = units(b.figure.value), d = now - was
  const since = day(reports[at]!.week_start) - day(b.week) === 7 * DAY ? 'since last week' : `since the week of ${longDate(b.week)}`
  if (d === 0n) return `No change ${since}`
  const size = d < 0n ? -d : d
  const tenths = was > 0n && !isPercent(f.unit) ? (size * 1000n + was / 2n) / was : null
  return `${d > 0n ? 'Up' : 'Down'} ${numText(formatUnits(size, SCALE))}${isPercent(f.unit) ? ' points' : ''}${tenths === null ? '' : ` (${tenths === 0n ? 'under 0.1' : numText(formatUnits(tenths, 1))}%)`} ${since}`
}
export interface Point { week: string; value: string }
/** The same figure over the last 12 reports up to this one, oldest first. */
export const series = (reports: Report[], at: number, f: Figure): Point[] => reports.slice(at)
  .flatMap((r) => { const x = r.figures.find((g) => same(f, g)); return x ? [{ week: r.week_start, value: x.value }] : [] }).slice(0, 12).reverse()

/** Where each point sits in a w by h box: weeks to scale from left to right, the lowest value at the bottom. */
export function plot(points: Point[], w: number, h: number): Array<{ x: number; y: number }> {
  const xs = points.map((p) => day(p.week)), ys = points.map((p) => Number(p.value)), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const r = (n: number) => Math.round(n * 10) / 10
  return points.map((_, i) => ({ x: r(x1 === x0 ? w / 2 : ((xs[i]! - x0) / (x1 - x0)) * w), y: r(y1 === y0 ? h / 2 : h - ((ys[i]! - y0) / (y1 - y0)) * h) }))
}
export const sourceText = (f: Figure): string => f.source_note ?? (() => { try { return new URL(f.source_url!).hostname.replace(/^www\./, '') } catch { return 'source' } })()
