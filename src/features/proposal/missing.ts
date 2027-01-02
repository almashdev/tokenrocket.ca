// What a proposal still needs before it is sent, each with the field it is written in: the same list on the website and in the app.
// It reads what is saved. The database refuses a proposal without a line or without an address; the rest is what a client asks about first.
export interface Draft { summary: string | null; weeks: number | null; canadian: boolean; total_cents: number; lines: unknown[]; milestones: Array<{ title: string; week: number }> }
export interface Missing { text: string; field: 'summary' | 'line_name_0' | 'weeks' | 'ms_title_0' | 'canadian' | `ms_week_${number}` | 'client' }
export function missingIn(d: Draft | null, client: { email: string | null; country: string | null }): Missing[] {
  const out: Missing[] = []
  if (!client.email) out.push({ text: 'An email address for the client, on the lead', field: 'client' })
  if (!d?.summary?.trim()) out.push({ text: 'What we will do, in a few sentences', field: 'summary' })
  if (!d?.lines.length || d.total_cents <= 0) out.push({ text: 'A line with a price', field: 'line_name_0' })
  if (!d?.weeks) out.push({ text: 'How many weeks it takes', field: 'weeks' })
  if (!d?.milestones.length) out.push({ text: 'The first milestone', field: 'ms_title_0' })
  const late = d?.weeks ? d.milestones.findIndex((m) => m.week > d.weeks!) : -1
  if (late >= 0) out.push({ text: `A week for "${d!.milestones[late]!.title}" that is inside the ${d!.weeks} weeks`, field: `ms_week_${late}` })
  if (d && client.country === 'CA' && !d.canadian) out.push({ text: 'The switch Canadian client: this client is in Canada and no HST is counted', field: 'canadian' })
  return out
}
