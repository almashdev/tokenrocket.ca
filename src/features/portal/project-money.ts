import { money } from '../../lib/money.ts'

/** Money made and cost per project and month (app.project_money_report): the Reports page, the app and the CSV. */
export interface Sums { currency: string; received_cents: number; refunded_cents: number; tax_cents: number; made_cents: number; cost_cents: number; left_cents: number }
export type ProjectSums = Sums & { project_id: string | null; number: string | null; name: string }
export interface ProjectMoney { from: string; to: string; rows: Array<ProjectSums & { month: string }>; projects: ProjectSums[]; months: Array<Sums & { month: string }>; totals: Sums[] }
export const MONEY_HELP = 'Money made is what was received, less refunds and HST. Cost is the approved expenses without HST. Each amount counts once, in the month it was received or spent, and each currency stands alone. Referral rewards count when they are added as an expense.'
export const HEAD = ['Received', 'Refunded', 'HST', 'Money made', 'Cost', 'Left']
export const figures = (s: Sums): string[] => [s.received_cents, s.refunded_cents, s.tax_cents, s.made_cents, s.cost_cents, s.left_cents].map((c) => money(c, s.currency))
export const projectName = (p: { number: string | null; name: string }): string => (p.number ? `${p.number} ${p.name}` : p.name)
export const sumsLine = (s: Sums): string => `Made ${money(s.made_cents, s.currency)}, cost ${money(s.cost_cents, s.currency)}`
export const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/
