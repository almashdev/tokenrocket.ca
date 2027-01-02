/** Only Admin and Sales write to leads (app.lead_claim and every other lead write check the same). */
export const sells = (role: string): boolean => role === 'admin' || role === 'sales';
/** A closed lead in the pool is opened again by an Admin only. */
export const canClaim = (role: string, status: string): boolean => role === 'admin' || (role === 'sales' && !['won', 'lost', 'spam'].includes(status));

/** An open lead with an open enquiry can be asked for more or declined; one that never sent its form gets the link to finish. */
export const canAnswer = (l: { status: string; enquiries: Array<{ status: string }> }) => !['won', 'lost', 'spam'].includes(l.status) && l.enquiries.some((e) => ['new', 'reviewing', 'proposal'].includes(e.status));
export const unfinished = (l: { status: string; source: string }) => l.source === 'unfinished_form' && !['won', 'lost', 'spam'].includes(l.status);

/** A new lead offered to one person first: who has it, and until when. Anybody may still claim it. */
export const offerLine = (o: { name: string; mine: boolean; until: string }, time: (iso: string) => string): string => o.mine ? `Offered to you until ${time(o.until)}: claim it, or it goes to the next person.` : `Offered to ${o.name} until ${time(o.until)}`
