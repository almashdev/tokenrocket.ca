import { figureText } from '../account/reports.ts'
import { longDate } from '../../lib/money.ts'

// The staff side of case studies, shared by the website pages and the app's view documents.
export const CASE_STATUS: Record<string, { text: string; tone: 'ok' | 'warm' | 'muted' }> = { draft: { text: 'draft', tone: 'muted' }, sent: { text: 'with the client', tone: 'warm' }, approved: { text: 'approved, not on the site', tone: 'warm' }, declined: { text: 'declined', tone: 'muted' }, withdrawn: { text: 'withdrawn', tone: 'muted' }, published: { text: 'on the site', tone: 'ok' } }
export interface CaseList { admin: boolean; rows: Array<{ id: string; status: string; title: string; slug: string | null; number: string; project: string; updated_at: string; published_at: string | null }>; ready: Array<{ project_id: string; number: string; project: string; delivered_at: string | null; figures: number }> }
export interface CaseFig { id: string; label: string; value: string; unit: string; week_start: string }
export interface StaffCase { id: string; admin: boolean; status: string; slug: string | null; title: string; challenge: string; work: string; quote: string; quote_by: string; show_name: boolean; public_name: string; client_note: string | null
  number: string; project: string; project_id: string; approved_at: string | null; sent_at: string | null; results: Array<{ figure_id: string; label: string; value: string; unit: string; source_url: string | null; source_note: string | null }>; figures: CaseFig[] }
/** The figures a case study may use, newest week first, as the pick list shows them. */
export const pickList = (c: StaffCase) => c.figures.map((f) => ({ id: f.id, label: f.label, text: figureText(f), week: `week of ${longDate(f.week_start)}` }))
export const nextStep = (c: StaffCase): string => ({ draft: 'Write it, then send it to the client.', sent: 'The client is reading it. You are told when they answer. Take it back to change it.', approved: c.admin ? 'The client approved this exact text. Publish it when you are ready. A change to the text needs a new approval.' : 'The client approved this exact text. An Admin publishes it.',
  declined: 'The client declined. You can change it and send it again if they agree.', withdrawn: 'The client withdrew it. Ask them before you send it again.', published: 'It is on the site.' } as Record<string, string>)[c.status] ?? ''
