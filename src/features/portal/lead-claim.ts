/** A closed lead in the pool is opened again by an Admin only (app.lead_claim checks the same). */
export const canClaim = (role: string, status: string): boolean => role === 'admin' || !['won', 'lost', 'spam'].includes(status)

/** An open lead with an open enquiry can be asked for more or declined; one that never sent its form gets the link to finish. */
export const canAnswer = (l: { status: string; enquiries: Array<{ status: string }> }) => !['won', 'lost', 'spam'].includes(l.status) && l.enquiries.some((e) => ['new', 'reviewing', 'proposal'].includes(e.status));
export const unfinished = (l: { status: string; source: string }) => l.source === 'unfinished_form' && !['won', 'lost', 'spam'].includes(l.status);

/** The order of every lead list (almash REQ-046): open leads before closed ones, the highest intent score first, then the newest. */
export const hottestFirst = <T extends { status: string; intent_score: number; created_at: string }>(rows: T[]): T[] => {
  const closed = (l: T) => Number(['won', 'lost', 'spam'].includes(l.status));
  return [...rows].sort((a, b) => closed(a) - closed(b) || b.intent_score - a.intent_score || Date.parse(b.created_at) - Date.parse(a.created_at));
}
