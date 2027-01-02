import { COUNTRIES } from '../visitors/countries.ts'
import type { Fixable } from './payment-fix.ts'

/** An invoice to any person or company (app.invoices_desk): shared by the Invoices page and the app. */
export interface DirectRow { id: string; number: string; label: string; client_name: string; company: string | null; currency: string; total_cents: number; paid_cents: number; status: string; due_on: string; issued_at: string; chase_count: number; overdue: boolean }
export interface DirectPayment extends Fixable { created_at: string; asset_code: string; chain: string; coin_amount: string | null; tx_hash: string }
export interface DirectOne extends Omit<DirectRow, 'client_name' | 'company'> { subtotal_cents: number; tax_cents: number; tax_bp: number; void_reason: string | null; pay_token: string; takes: boolean; stop?: { kind: string; why: string; at: string; by: string | null } | null; by: string | null; refund_limit_cents: number
  client: { name: string; email: string; company: string | null; country: string | null }; lines: Array<{ label: string; cents: number }>; payments: DirectPayment[]
  assets: Array<{ code: string; symbol: string; chain: string }>; notices: Array<{ id: string; code: string; at: string; quiet: boolean; can_email: boolean }> }
export interface Desk { tax_bp_ca: number; due_days: number; rows: DirectRow[]; one: DirectOne | null }

export const LINES = 10
export const HELP = 'For a person or company without a project: a partner, a talk, a one-off job. They pay in crypto from the link in the email, with no account. Work on a project is invoiced on the project.'
export const KNOWN = 'If we know the email address, the invoice goes to that client and keeps their name.'
export const countries = (): Array<[string, string]> => [['', 'Not known'], ...Object.entries(COUNTRIES).map(([c, [n]]): [string, string] => [c, n]).sort((a, b) => a[1].localeCompare(b[1]))]
