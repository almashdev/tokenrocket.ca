// Token unlock schedule planner (REQ-029): a supply calendar, nothing else. No price, value or return is read or shown. Pure.
// Shares are whole hundredths of a percent and amounts are BigInt, so the months always add up to the supply exactly.
export const MAX_GROUPS = 10;
export interface GroupIn { name: string; percent: string; start: string; cliff: string; months: string }
export interface Group { name: string; bp: number; startBp: number; cliff: number; months: number; tokens: bigint }
export interface Month { month: number; added: bigint; total: bigint; byGroup: bigint[] }
export interface Unlock { supply: bigint; groups: Group[]; rows: Month[]; last: number }
export const EXAMPLE = 'supply=1000000000&n1=Community&p1=40&u1=10&c1=0&m1=36&n2=Team&p2=20&u2=0&c2=12&m2=36&n3=Treasury&p3=25&u3=0&c3=6&m3=48&n4=Early+backers&p4=15&u4=0&c4=12&m4=24';
const clean = (s: string | null, n: number): string => [...(s ?? '')].filter((c) => c >= ' ' && c !== '\u007f').join('').trim().slice(0, n);
export const readGroups = (q: URLSearchParams): GroupIn[] => Array.from({ length: MAX_GROUPS }, (_, i) => i + 1)
  .map((i) => ({ name: clean(q.get(`n${i}`), 40), percent: clean(q.get(`p${i}`), 8), start: clean(q.get(`u${i}`), 8), cliff: clean(q.get(`c${i}`), 4), months: clean(q.get(`m${i}`), 4) }))
  .filter((g) => g.name || g.percent);
const bp = (s: string): number | null => { const m = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(s.replace(/%$/, '').trim()); if (!m) return null; const v = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')); return v <= 10000 ? v : null; };
const months = (s: string): number | null => (s === '' ? 0 : /^\d{1,3}$/.test(s) && Number(s) <= 120 ? Number(s) : null);
export const pctText = (b: number): string => (b % 100 ? (b / 100).toFixed(2).replace(/0$/, '') : String(b / 100));
/** A comma or a space is a thousands mark only: "12,50" is refused, never read as 1250. */
export const readSupply = (s: string): bigint | null => { const t = s.trim(), d = /^\d{1,3}([\s,_]\d{3})+$/.test(t) ? t.replace(/[\s,_]/g, '') : t; return /^\d{1,15}$/.test(d) && BigInt(d) > 0n ? BigInt(d) : null; };

/** What one group has unlocked in all by the end of month m. The first monthly part comes one month after the cliff. */
function unlockedBy(g: Group, m: number): bigint {
  const atStart = (g.tokens * BigInt(g.startBp)) / 10000n, rest = g.tokens - atStart;
  if (g.months === 0) return m >= g.cliff ? g.tokens : atStart;
  return atStart + (rest * BigInt(Math.min(Math.max(m - g.cliff, 0), g.months))) / BigInt(g.months);
}
export function unlock(supplyText: string, input: GroupIn[]): Unlock | { problems: string[] } {
  const problems: string[] = [], groups: Group[] = [];
  const supply = readSupply(supplyText);
  if (supply === null) problems.push('Enter the total supply as a whole number, up to 999 trillion.');
  if (!input.length) problems.push('Add at least one group with its percent of the supply.');
  for (const [i, g] of input.entries()) {
    const name = g.name || `Group ${i + 1}`, share = bp(g.percent), start = g.start === '' ? 0 : bp(g.start), cliff = months(g.cliff), run = months(g.months);
    if (share === null || share === 0) problems.push(`${name}: enter its percent of the supply, above 0 and up to 100.`);
    if (start === null) problems.push(`${name}: the percent unlocked at the start is a number from 0 to 100.`);
    if (cliff === null) problems.push(`${name}: the cliff is a whole number of months, up to 120.`);
    if (run === null) problems.push(`${name}: the months of unlocking are a whole number, up to 120.`);
    if (share && start !== null && cliff !== null && run !== null) groups.push({ name, bp: share, startBp: start, cliff, months: run, tokens: 0n });
  }
  const sum = groups.reduce((n, g) => n + g.bp, 0);
  if (!problems.length && sum !== 10000) problems.push(`The groups add up to ${pctText(sum)} percent. They must add up to 100: ${sum < 10000 ? `${pctText(10000 - sum)} percent is missing` : `take off ${pctText(sum - 10000)} percent`}.`);
  if (problems.length || supply === null) return { problems };
  let left = supply;
  groups.forEach((g, i) => { g.tokens = i === groups.length - 1 ? left : (supply * BigInt(g.bp)) / 10000n; left -= g.tokens; });
  const last = Math.max(...groups.map((g) => (g.startBp === 10000 ? 0 : g.cliff + g.months)));
  const rows: Month[] = [];
  for (let m = 0; m <= last; m++) { const byGroup = groups.map((g) => unlockedBy(g, m)), total = byGroup.reduce((a, b) => a + b, 0n); rows.push({ month: m, byGroup, total, added: total - (rows[m - 1]?.total ?? 0n) }); }
  return { supply, groups, rows, last };
}
export const num = (n: bigint): string => n.toLocaleString('en-CA');
export const shareOf = (n: bigint, supply: bigint): string => { const b = Number((n * 10000n) / supply); return `${pctText(b)}%`; };
/** A cell a spreadsheet cannot read as a formula, quoted. */
const cell = (s: string): string => `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
export const unlockCsv = (u: Unlock): string => [['Month', 'Unlocked this month', 'Unlocked in all', 'Percent of supply', ...u.groups.map((g) => `${g.name} in all`)].map(cell).join(','),
  ...u.rows.map((r) => [r.month, r.added, r.total, shareOf(r.total, u.supply).replace('%', ''), ...r.byGroup].join(','))].join('\r\n') + '\r\n';
