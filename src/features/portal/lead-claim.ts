/** A closed lead in the pool is opened again by an Admin only (app.lead_claim checks the same). */
export const canClaim = (role: string, status: string): boolean => role === 'admin' || !['won', 'lost', 'spam'].includes(status)
