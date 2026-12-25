/** What a client sent beyond an over-paid invoice, shared by the Payments page and the app. */
export interface Extra { id: string; invoice: string; project_id: string; client_name: string; chain: string; amount: string; cents: number; currency: string; can_return: boolean; invoices: Array<{ id: string; number: string }> }
export const EXTRA_HELP = "The client sent more than the invoice. Ask what they prefer: credit it to an open invoice, or send it back from our wallet yourself and record the transfer here. The site never sends money."
export const EXTRA_ADMIN = "Above the Finance limit: an Admin records the return."
