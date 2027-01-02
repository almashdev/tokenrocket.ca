import { blockById, type Ctx } from '@almash/kit/place-data';
import { kindName, STATE, type Calendar } from './model.ts';

// The month of marketing email (0164). Apart from model.ts: the place data reads files, so this part never goes to the browser.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthName = (m: string): string => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
export const monthStep = (m: string, by: number): string => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + by, 1)).toISOString().slice(0, 7);
const toronto = { place: { slug: 'canada-ontario-toronto', name: 'Toronto' }, data: () => null } as unknown as Ctx;
/** The heritage months and days of the kit, as [when, name]: "March" or "March 21". */
const observances = (): string[][] => blockById('observances')?.build(toronto)?.section.table?.rows.map((r) => r.map(String)) ?? [];

export interface Entry { tone: 'email' | 'greeting' | 'day'; title: string; detail: string; id?: string }
export interface CalendarDay { on: string; day: number; entries: Entry[] }
/** One month: what lasts all month, its first weekday (0 is Sunday) and every day with its holidays, greetings and emails. */
export function calendarMonth(c: Calendar): { title: string; first: number; allMonth: string[]; days: CalendarDay[] } {
  const y = Number(c.month.slice(0, 4)), m = Number(c.month.slice(5)), name = MONTHS[m - 1]!, obs = observances().filter(([when]) => when!.split(' ')[0] === name);
  const days = Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i): CalendarDay => ({ on: `${c.month}-${String(i + 1).padStart(2, '0')}`, day: i + 1, entries: [] }));
  const at = (on: string) => days[Number(on.slice(8)) - 1]!;
  for (const e of c.emails) at(e.on).entries.push({ tone: 'email', title: e.subject, detail: `${kindName(e.kind)}, ${STATE[e.status].toLowerCase()}`, id: e.id });
  for (const g of c.greetings) at(g.on).entries.push({ tone: 'greeting', title: g.name, detail: g.state === 'sent' ? 'Greeting sent' : g.state === 'planned' ? 'Greeting planned' : 'No greeting' });
  for (const [when, what] of obs) {
    const day = Number(when!.split(' ')[1]);
    if (day && !days[day - 1]!.entries.some((e) => e.title === what)) days[day - 1]!.entries.push({ tone: 'day', title: what!, detail: 'Worth a mention' });
  }
  return { title: monthName(c.month), first: new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), allMonth: obs.filter(([when]) => !when!.includes(' ')).map(([, what]) => what!), days };
}
