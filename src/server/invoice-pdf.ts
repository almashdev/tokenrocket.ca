import 'server-only';
import { agreementPdf, type Block } from '@almash/kit/esign';
import { longDate, money } from '@/lib/money';

// An invoice as a PDF, drawn with the kit's document renderer (the same look as the signed statements).
export interface InvoiceDoc { number: string; label: string; status: string; currency: string; subtotal_cents: number; tax_cents: number; total_cents: number; paid_cents: number; issued_at: string; due_on: string
  paid_at: string | null; tax_bp: number; project: string; project_name: string; client_name: string; client_company: string | null; client_email: string; client_country: string | null; provider: string; address: string | null; desk: string }
export function invoiceBlocks(d: InvoiceDoc): Block[] {
  const b: Block[] = [{ t: 'title', text: `Invoice ${d.number}` },
    { t: 'p', text: `From ${d.provider}${d.address ? `, ${d.address}` : ''}. Questions: ${d.desk}.` },
    { t: 'p', text: `To ${d.client_name}${d.client_company ? `, ${d.client_company}` : ''} (${d.client_email}).` },
    { t: 'p', text: `Issued ${longDate(d.issued_at)}. Due ${longDate(d.due_on)}. Project ${d.project}, ${d.project_name}.` },
    { t: 'h', text: 'Amount' }, { t: 'li', text: `${d.label}: ${money(d.subtotal_cents, d.currency)}` }];
  if (d.tax_cents > 0) b.push({ t: 'li', text: `HST (${d.tax_bp / 100} percent): ${money(d.tax_cents, d.currency)}` });
  b.push({ t: 'li', text: `Total: ${money(d.total_cents, d.currency)}` });
  if (d.paid_cents > 0) b.push({ t: 'li', text: `Paid: ${money(d.paid_cents, d.currency)}${d.paid_at ? ` on ${longDate(d.paid_at)}` : ''}` });
  b.push({ t: 'li', text: `Still due: ${money(Math.max(d.total_cents - d.paid_cents, 0), d.currency)}` });
  b.push({ t: 'p', text: d.status === 'paid' ? 'Paid in full. Thank you.' : 'Pay in crypto from your client account at tokenrocket.ca/account: pick the coin and network, and send the exact amount shown to the address shown.' });
  if (d.tax_cents === 0) b.push({ t: 'p', text: 'No Canadian sales tax is charged on services to clients outside Canada.' });
  return b;
}
export const invoicePdf = (d: InvoiceDoc): Promise<Uint8Array> => agreementPdf(invoiceBlocks(d), { title: `Invoice ${d.number}`, createdAt: new Date(d.issued_at), footer: `${d.provider} . Invoice ${d.number}` });
