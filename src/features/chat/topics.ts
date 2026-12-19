// Live chat instant reply (REQ-103; kit chat). An invoice, payment, contract or legal question reads a fixed answer at once,
// then a person replies. No line gives financial or legal advice, a price or a promise.
import type { Escalation } from '@almash/kit/chat';

export const HOLD: Partial<Record<Escalation, string>> = {
  payment: 'Invoices, payments and contracts are handled by a person on our team. A team member will reply here shortly.',
  legal: 'We cannot give legal advice. A team member will reply here shortly.',
  problem: 'This needs a person on our team. A team member will reply here shortly.'
};
