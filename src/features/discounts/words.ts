import { longDate, money } from '../../lib/money.ts'

// Discount codes in words (0162): the same on the staff page, in the client's account and in the app.
export interface CodeUse { enquiry_id: string; number: string; project_name: string; cents: number; currency: string; at: string; by: string | null; by_client: boolean; released_at: string | null; why: string | null }
export interface Code { id: string; code: string; source: string; words: string; state: string; last_day: string | null; used: number; max_uses: number | null; max_per_client: number | null; min_usd_cents: number | null; min_cad_cents: number | null; note: string | null; by: string | null; lead_id: string | null; uses: CodeUse[] }
export interface Codes { rows: Code[]; waiting: number; prize: { on: boolean; prize: string | null; percent: number; usd_cents: number; cad_cents: number } }
export interface ClientCode { code: string; words: string; last_day: string | null; state: string; used: { project_name: string; cents: number; currency: string } | null }
export const CODE_STATE: Record<string, string> = { open: 'open', used: 'used up', ended: 'ended', stopped: 'stopped' }
/** What limits it: "until March 1, 2027, for prices from USD 500.00, 1 of 10 used, once for each client". */
export function codeLimits(c: Code): string {
  const min = [money(c.min_usd_cents, 'usd'), money(c.min_cad_cents, 'cad')].filter(Boolean).join(' or ')
  return [c.last_day && `until ${longDate(c.last_day)}`, min && `for prices from ${min}`, c.max_uses ? `${c.used} of ${c.max_uses} used` : c.used ? `used ${c.used === 1 ? 'once' : `${c.used} times`}` : 'not used yet',
    c.max_per_client && (c.max_per_client === 1 ? 'once for each client' : `${c.max_per_client} times for each client`)].filter(Boolean).join(', ')
}
export const useLine = (u: CodeUse): string => `${u.released_at ? `Given back, ${(u.why ?? 'taken off').toLowerCase()}: ` : ''}${money(u.cents, u.currency)} off ${u.project_name}, put on by ${u.by_client ? 'the client' : u.by ?? 'staff'}`
/** What an Admin reads about the prize codes of the game. */
export function prizeLine(c: Codes): string {
  const p = c.prize, worth = p.percent > 0 ? `${p.percent} percent` : [p.usd_cents > 0 && money(p.usd_cents, 'usd'), p.cad_cents > 0 && money(p.cad_cents, 'cad')].filter(Boolean).join(' or ')
  if (worth) return `A prize code of the game takes ${worth} off one proposal of the person who won it. New prizes appear in this list by themselves.`
  return `A prize code of the game has no value yet, so nobody can use one on a proposal.${c.waiting > 0 ? ` ${c.waiting} ${c.waiting === 1 ? 'person waits' : 'people wait'} with one.` : ''} An Admin writes the value in Settings, Prize game.`
}
/** For the client: what the code does, and until when or where it was used. */
export const clientCodeLine = (c: ClientCode): string => `${c.words}. ${c.used ? `Used on ${c.used.project_name}: ${money(c.used.cents, c.used.currency)} off.` : c.state === 'open' ? `Type it on a proposal before you accept${c.last_day ? `, until ${longDate(c.last_day)}` : ''}.` : c.state === 'ended' && c.last_day ? `It ended on ${longDate(c.last_day)}.` : 'It is not in use any more.'}`
