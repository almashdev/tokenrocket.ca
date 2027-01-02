import 'server-only';
import { agreementPdf, type Block } from '@almash/kit/esign';
import { chainName } from '@/lib/crypto/chains';
import { longDate, money } from '@/lib/money';

/** One payment as the client's papers show it: the day, the amount, the coin and the public transaction. */
export interface PaidLine { at: string; kind: string; amount_cents: number; chain: string | null; tx_hash: string | null; coin: string | null }
const paidLine = (y: PaidLine, currency: string) => `${longDate(y.at)}: ${y.kind === 'refund' ? 'refund sent, ' : ''}${money(y.amount_cents, currency)}${y.coin ? `, ${y.coin}` : ''}${y.chain ? ` on ${chainName(y.chain)}` : ''}${y.tx_hash ? `, transaction ${y.tx_hash}` : ''}`;
// An invoice as a PDF, drawn with the kit's document renderer (the same look as the signed statements).
export interface InvoiceDoc { number: string; label: string; status: string; currency: string; subtotal_cents: number; tax_cents: number; total_cents: number; paid_cents: number; issued_at: string; due_on: string
  paid_at: string | null; tax_bp: number; project: string | null; project_name: string | null; lines?: Array<{ label: string; cents: number }>; client_name: string; client_company: string | null; client_email: string; client_country: string | null; provider: string; address: string | null; desk: string; payments?: PaidLine[] }
export function invoiceBlocks(d: InvoiceDoc): Block[] {
  const b: Block[] = [{ t: 'title', text: `Invoice ${d.number}` },
    { t: 'p', text: `From ${d.provider}${d.address ? `, ${d.address}` : ''}. Questions: ${d.desk}.` },
    { t: 'p', text: `To ${d.client_name}${d.client_company ? `, ${d.client_company}` : ''} (${d.client_email}).` },
    { t: 'p', text: `Issued ${longDate(d.issued_at)}. Due ${longDate(d.due_on)}.${d.project ? ` Project ${d.project}, ${d.project_name}.` : ''}` },
    { t: 'h', text: 'Amount' }, ...(d.lines?.length ? [{ t: 'p', text: `For: ${d.label}.` } as Block, ...d.lines.map((l): Block => ({ t: 'li', text: `${l.label}: ${money(l.cents, d.currency)}` }))] : [{ t: 'li', text: `${d.label}: ${money(d.subtotal_cents, d.currency)}` } as Block])];
  if (d.tax_cents > 0) b.push({ t: 'li', text: `HST (${d.tax_bp / 100} percent): ${money(d.tax_cents, d.currency)}` });
  b.push({ t: 'li', text: `Total: ${money(d.total_cents, d.currency)}` });
  if (d.paid_cents > 0) b.push({ t: 'li', text: `Paid: ${money(d.paid_cents, d.currency)}${d.paid_at ? ` on ${longDate(d.paid_at)}` : ''}` });
  b.push({ t: 'li', text: `Still due: ${money(Math.max(d.total_cents - d.paid_cents, 0), d.currency)}` });
  if (d.payments?.length) b.push({ t: 'h', text: d.status === 'paid' ? 'Receipt' : 'Payments received' }, ...d.payments.map((y): Block => ({ t: 'li', text: paidLine(y, d.currency) })));
  b.push({ t: 'p', text: d.status === 'paid' ? 'Paid in full. Thank you.' : d.project ? 'Pay in crypto from your client account at tokenrocket.ca/account: pick the coin and network, and send the exact amount shown to the address shown.' : 'Pay in crypto from the link in the email this invoice came with: pick the coin and network, and send the exact amount shown to the address shown.' });
  if (d.tax_cents === 0) b.push({ t: 'p', text: 'No Canadian sales tax is charged on services to clients outside Canada.' });
  return b;
}
export const invoicePdf = (d: InvoiceDoc): Promise<Uint8Array> => agreementPdf(invoiceBlocks(d), { title: `Invoice ${d.number}`, createdAt: new Date(d.issued_at), footer: `${d.provider} . Invoice ${d.number}` });

export interface StatementDoc { client_name: string; client_company: string | null; client_email: string; provider: string; address: string | null; desk: string
  invoices: Array<{ number: string; label: string; status: string; currency: string; total_cents: number; paid_cents: number; issued_at: string; due_on: string; project: string | null }>
  payments: Array<PaidLine & { invoice: string; currency: string }> }
/** The statement of account: every invoice, every payment, and what is due in each currency. */
export function statementBlocks(d: StatementDoc, now: Date): Block[] {
  const b: Block[] = [{ t: 'title', text: 'Statement of account' },
    { t: 'p', text: `From ${d.provider}${d.address ? `, ${d.address}` : ''}. Questions: ${d.desk}.` },
    { t: 'p', text: `To ${d.client_name}${d.client_company ? `, ${d.client_company}` : ''} (${d.client_email}).` }, { t: 'p', text: `As of ${longDate(now.toISOString())}.` }, { t: 'h', text: 'Summary' }];
  for (const cur of [...new Set(d.invoices.map((i) => i.currency))]) {
    const own = d.invoices.filter((i) => i.currency === cur), total = own.reduce((n, i) => n + i.total_cents, 0), paid = own.reduce((n, i) => n + i.paid_cents, 0), due = own.filter((i) => i.status === 'open').reduce((n, i) => n + i.total_cents - i.paid_cents, 0);
    b.push({ t: 'li', text: `Invoiced ${money(total, cur)}. Paid ${money(paid, cur)}. Still due ${money(due, cur)}.` });
  }
  if (!d.invoices.length) b.push({ t: 'p', text: 'There are no invoices yet.' });
  if (d.invoices.length) b.push({ t: 'h', text: 'Invoices' }, ...d.invoices.map((i): Block => ({ t: 'li', text: `${[i.number, i.project, i.label].filter(Boolean).join(', ')}: ${money(i.total_cents, i.currency)}. Issued ${longDate(i.issued_at)}. ${i.status === 'paid' ? 'Paid in full.' : i.status === 'open' ? `Due ${longDate(i.due_on)}: ${money(i.total_cents - i.paid_cents, i.currency)}.` : `${i.status}.`}` })));
  if (d.payments.length) b.push({ t: 'h', text: 'Payments' }, ...d.payments.map((y): Block => ({ t: 'li', text: `${y.invoice}, ${paidLine(y, y.currency)}` })));
  return b;
}
export const statementPdf = (d: StatementDoc, now: Date): Promise<Uint8Array> => agreementPdf(statementBlocks(d, now), { title: 'Statement of account', createdAt: now, footer: `${d.provider} . Statement of account` });
