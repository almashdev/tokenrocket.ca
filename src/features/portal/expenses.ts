import { longDate, money } from '../../lib/money.ts'

/** Expenses (app.expenses_desk): shared by the Expenses page and the app. */
export interface Expense { id: string; spent_on: string; supplier: string; what: string; account: string; kind: string; currency: string; amount_cents: number; tax_cents: number; project: string | null; project_id: string | null; payer: string | null; mine: boolean; paid_from: string | null
  status: string; added_by: string | null; decided_by: string | null; why: string | null; paid_back_on: string | null; paid_back_note: string | null; repeated: boolean; receipt: string | null; can_decide: boolean; can_pay_back: boolean; can_void: boolean }
export interface ExpenseDesk { all: boolean; rows: Expense[]; owed: Array<{ name: string; currency: string; cents: number; count: number }>; waiting: number; month: Record<string, number>; kinds: Array<{ code: string; name: string }>; projects: Array<{ number: string; name: string }>
  people: Array<{ id: string; name: string }>; repeats: Array<{ id: string; supplier: string; what: string; kind: string; currency: string; amount_cents: number; day: number; paid_from: string; project: string | null }> }

export const RECEIPT_MAX = 10 * 1024 * 1024
export const RECEIPT_TYPES = 'application/pdf,image/jpeg,image/png'
export const INTRO = (all: boolean) => (all ? 'What the company spent, with its receipt. Nothing here sends money: you pay outside the site and record it.' : 'Add what you paid yourself for work, with its receipt. Finance checks it and pays you back. You see only your own.')
export const FILTERS: Array<[string, string]> = [['', 'All'], ['waiting', 'Waiting'], ['owed', 'To pay back'], ['void', 'Voided']]
export const FROM: Array<[string, string]> = [['bank', 'The bank account'], ['crypto', 'A crypto wallet']]
const from = (v: string | null) => (v === 'bank' ? 'the bank' : 'crypto')
export const paidBy = (e: Expense): string => (e.payer ? (e.mine ? 'You' : e.payer) : `The company, from ${from(e.paid_from)}`)
export const repeatFrom = (v: string): string => `from ${from(v)}`
/** Where it stands, in words. */
export const stateOf = (e: Expense): { text: string; tone: 'hot' | 'warm' | 'ok' | 'muted' } => (e.status === 'waiting' ? { text: 'waiting', tone: 'hot' } : e.status === 'declined' ? { text: 'declined', tone: 'muted' } : e.status === 'void' ? { text: 'voided', tone: 'muted' }
  : e.payer && !e.paid_back_on ? { text: 'to pay back', tone: 'warm' } : { text: e.payer ? 'paid back' : 'approved', tone: 'ok' })
export const payers = (d: ExpenseDesk): Array<[string, string]> => [...FROM.map(([v, l]): [string, string] => [v, `The company: ${l.toLowerCase()}`]), ['me', 'Me, pay me back'], ...d.people.map((p): [string, string] => [p.id, p.name])]
export const factsOf = (e: Expense): Array<[string, string]> => [['For', e.what], ['Kind', e.kind], ['Amount', `${money(e.amount_cents, e.currency)}${e.tax_cents ? `, HST in it ${money(e.tax_cents, e.currency)}` : ''}`], ['Paid on', longDate(e.spent_on)], ['Paid by', paidBy(e)],
  ...([['Project', e.project], ['Added by', e.repeated ? 'The monthly list' : e.added_by], ['Answered by', e.decided_by], ['Why', e.why], ['Paid back', e.paid_back_on ? `${longDate(e.paid_back_on)}${e.paid_back_note ? `, ${e.paid_back_note}` : ''}` : null]] as Array<[string, string | null]>).filter((r): r is [string, string] => !!r[1])]
