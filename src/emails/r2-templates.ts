import { stop } from '@almash/kit/time';
import { chainName } from '../lib/crypto/chains.ts';
import { changePrice } from '../features/proposal/words.ts';
import { longDate, money } from '../lib/money.ts';
import { button, bullets, esc, layout, para, rows, short, subjectLine, textFooter, type EmailContext, type Rendered } from './theme.ts';

// R2 emails: proposals, the statement of work, invoices and payments, the project's moments, the client account and
// the staff side of each. The data is the notice's facts (app.notice_facts) plus the moment's own values. Every
// email has a button to the one page where the next step is done; staff emails carry no contact details.
type Data = Record<string, unknown>;
const s = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const first = (v: unknown): string => s(v).split(/\s+/)[0] ?? '';
export { money, longDate };
const timeOf = (v: unknown) => { const d = new Date(s(v)); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-CA', { hour: 'numeric', minute: '2-digit', month: 'long', day: 'numeric', timeZone: 'America/Toronto', timeZoneName: 'short' }); };
const paidLines = (d: Data): Array<[string, unknown]> => (Array.isArray(d.paid) ? d.paid : []).map((x: Record<string, unknown>) => ['Sent', `${s(x.amount)}, transaction ${s(x.tx_hash)}`]);
/** Where a client opens it: their project, or the payment page of an invoice that has none (0163). */
const projectUrl = (d: Data, c: EmailContext) => (!d.project_id && d.pay_token ? `${c.appUrl}/pay/${encodeURIComponent(s(d.pay_token))}` : `${c.appUrl}/account/projects/${encodeURIComponent(s(d.project_id))}`);
const openIt = (d: Data) => (!d.project_id && d.pay_token ? 'Open the invoice' : 'Open my project');
const staffUrl = (d: Data, c: EmailContext) => (!d.project_id && d.invoice_id ? `${c.appUrl}/staff/invoices?on=${encodeURIComponent(s(d.invoice_id))}` : `${c.appUrl}/staff/projects/${encodeURIComponent(s(d.project_id))}`);
const proposalUrl = (d: Data, c: EmailContext) => `${c.appUrl}/proposal/${encodeURIComponent(s(d.token))}`;

interface Mail { subject: string; title: string; preview: string; hello?: boolean; lines: string[]; list?: string[]; facts?: Array<[string, unknown]>; cta?: [string, string]; after?: string[] }
/** One email in the theme: plain lines (escaped here), the facts table, one button. */
function mail(d: Data, c: EmailContext, m: Mail): Rendered {
  const hello = m.hello === false ? null : first(d.name) ? `Hi ${first(d.name)},` : 'Hi,';
  const facts = (m.facts ?? []).filter(([, v]) => v !== '' && v !== null && v !== undefined);
  const html = (hello ? para(esc(hello)) : '') + m.lines.map((l) => para(esc(l))).join('') + (m.list?.length ? bullets(m.list) : '') + (facts.length ? rows(facts) : '') + (m.cta ? button(m.cta[0], m.cta[1]) : '') + (m.after ?? []).map((l) => para(esc(l))).join('');
  const text = [...(hello ? [hello, ''] : []), ...m.lines, ...(m.list ?? []).map((l) => `- ${l}`), ...(facts.length ? ['', ...facts.map(([k, v]) => `${k}: ${s(v)}`)] : []), ...(m.cta ? ['', `${m.cta[0]}: ${m.cta[1]}`] : []), ...(m.after?.length ? ['', ...m.after] : []), textFooter(c)].join('\n');
  return { subject: subjectLine(m.subject), html: layout({ title: m.title, preview: m.preview, ctx: c, body: html }), text };
}
const num = (d: Data) => s(d.number), name = (d: Data) => s(d.project_name) || 'your project';

const myRequest = (d: Data, c: EmailContext) => `${c.appUrl}/my-request/${encodeURIComponent(s(d.token))}`;

const digestLines = (v: unknown): Array<[string, string]> => (Array.isArray(v) ? v : []).map(([words, n, currency]: [string, number, string?]) => [words, currency ? money(n, currency) : String(n)]);
const CHOSEN = 'You chose this email. Switch it off under Alerts in the staff portal.';

export const R2_TEMPLATES: Record<string, (d: Data, c: EmailContext) => Rendered> = {
  // ---- the enquiry and the chat (0141): to the person who wrote to us
  chat_received: (d, c) => mail(d, c, { subject: 'We have your chat with TokenRocket', title: 'We have your chat', preview: 'We can now reach you at this address.',
    lines: ['This email address was left in the chat on our site, so our team can reach you when you are away.', 'Open the site in the same browser to read our answers and keep talking. You can also reply to this email.'],
    facts: [['Reference', d.number]], cta: ['Open the chat', c.appUrl], after: ['Was it not you? You can ignore this email. We add you to no mailing list.'] }),
  game_code: (d, c) => mail(d, c, { subject: 'Your TokenRocket prize code', title: 'Your prize code', preview: 'Keep this email: the code is in it.',
    lines: ['Thanks for playing. Here is your code. Write it in the message of your enquiry and we apply it to your proposal, or type it on the proposal yourself before you accept.'],
    facts: [['Prize', d.prize], ['Code', d.code], ['Takes off', s(d.worth).replace(/ off$/, '')], ['Valid until', longDate(d.valid_until)]], cta: ['Start a project', `${c.appUrl}/contact`] }),
  enquiry_unfinished: (d, c) => mail(d, c, { subject: 'Your TokenRocket enquiry is still saved', title: 'Your enquiry is still saved', preview: `The link works until ${longDate(d.until)}.`,
    lines: [`You saved ${s(d.project_name) ? `your enquiry about ${s(d.project_name)}` : 'your enquiry'} to finish it later. Your answers are still there. Nothing has been sent to our team yet.`],
    cta: ['Finish my enquiry', `${c.appUrl}/contact?continue=${encodeURIComponent(s(d.token))}`], after: [`The link works until ${longDate(d.until)}. This is the only reminder.`] }),
  enquiry_finish: (d, c) => mail(d, c, { subject: 'Would you like to finish your enquiry?', title: 'Finish your enquiry', preview: 'A few questions, then a person on our team reads it.',
    lines: ['This address was left in a form on our site, and the form was not sent. Was something unclear? Reply to this email and we help you.', 'Or finish it from this link. A person on our team reads every enquiry and replies by email.'],
    cta: ['Finish my enquiry', `${c.appUrl}/contact?continue=${encodeURIComponent(s(d.token))}`], after: [`The link works until ${longDate(d.until)}. Was it not you? You can ignore this email.`] }),
  enquiry_needs_info: (d, c) => mail(d, c, { subject: `A question about your enquiry ${num(d)}`, title: 'We have a question', preview: 'Your answer lets us go on.',
    lines: [`Thanks for your enquiry about ${name(d)}. Before we go on, we need to know:`, s(d.words)], facts: [['Reference', num(d)]], cta: ['Answer the question', myRequest(d, c)], after: ['You can also reply to this email.'] }),
  enquiry_declined: (d, c) => mail(d, c, { subject: `About your enquiry ${num(d)}`, title: 'We cannot take this project on', preview: 'Why, and what you can do next.',
    lines: [`Thank you for your enquiry about ${name(d)}. We read it, and we cannot take it on.`, s(d.words), 'You owe nothing. If your plans change, send us a new enquiry and we look at it again.'], facts: [['Reference', num(d)]], cta: ['View my request', myRequest(d, c)] }),
  lead_follow_up: (d, c) => mail(d, c, { subject: `Are you still planning ${short(name(d))}?`, title: 'Are you still planning this?', preview: 'One line from you is enough.',
    lines: [`We wrote to you about ${name(d)} and did not hear back. Are you still planning it?`, 'Tell us where you are. If it is over, say so and we close it.'], facts: [['Reference', num(d)]],
    cta: s(d.token) ? ['Tell us where you are', myRequest(d, c)] : ['Send us an enquiry', `${c.appUrl}/contact`], after: ['You can also reply to this email. We do not remind you again.'] }),
  // ---- marketing (0141): only to people who agreed to it, with an unsubscribe link in the footer
  game_code_ending: (d, c) => mail(d, c, { subject: `Your prize code ends on ${longDate(d.valid_until)}`, title: 'Your prize code ends soon', preview: `Use it before ${longDate(d.valid_until)}.`,
    lines: ['Your prize code from our game is still unused. Write it in the message of your enquiry and we apply it to your proposal.'], facts: [['Prize', d.prize], ['Code', d.code], ['Valid until', longDate(d.valid_until)]], cta: ['Start a project', `${c.appUrl}/contact`] }),
  client_next_project: (d, c) => mail(d, c, { subject: 'What is next after ' + short(name(d)) + '?', title: 'What is next?', preview: 'Tell us your next step and we plan it with you.',
    lines: [`It has been a while since we delivered ${name(d)}. Are you planning a next step: a new campaign, more community work or another launch?`, 'Tell us what you have in mind. A person on our team replies with a plan and a price.'], cta: ['Start my next project', `${c.appUrl}/contact`], after: ['We ask this once.'] }),
  // ---- the client: proposals
  proposal_ready: (d, c) => mail(d, c, { subject: `Your TokenRocket proposal for ${short(name(d))}`, title: 'Your proposal is ready', preview: `Open it, sign it and pay the deposit on one page.`,
    lines: [`Here is our proposal for ${name(d)}: what we will do, in what order, and the price.`, 'Read it, then accept, sign the statement of work and pay the deposit in crypto from the same page. It takes a few minutes.'],
    facts: [['Reference', num(d)], ['Total', money(d.total_cents, d.currency)], ['Deposit to start', money(d.deposit_cents, d.currency)], ['Open until', longDate(d.expires_at)]],
    cta: ['Open my proposal', proposalUrl(d, c)], after: ['Questions about any line? Reply to this email and the person who wrote it answers.'] }),
  proposal_reminder: (d, c) => mail(d, c, { subject: `Your proposal for ${short(name(d))} is open until ${longDate(d.expires_at)}`, title: 'Your proposal is still open', preview: 'A reminder that your proposal is open.',
    lines: [`Your proposal for ${name(d)} is open until ${longDate(d.expires_at)}. After that date we close it and the price and dates are no longer held.`],
    facts: [['Reference', num(d)], ['Total', money(d.total_cents, d.currency)]], cta: ['Open my proposal', proposalUrl(d, c)], after: ['Need more time or a change? Reply to this email.'] }),
  proposal_start_near: (d, c) => {
    const by = longDate(d.start_by), launch = s(d.launch_on) ? longDate(d.launch_on) : '', what = d.accepted ? 'the statement of work' : 'your proposal';
    return mail(d, c, { subject: d.late ? `Sign today to start ${short(name(d))} in time` : `Sign by ${by} to start ${short(name(d))} in time`, title: d.late ? 'The work should start now' : 'Your start day is near', preview: d.late ? 'Your signature is the next step.' : `Sign by ${by}.`,
      lines: [d.late ? `Work on ${name(d)} should start now${launch ? `, so the plan has its time before your launch on ${launch}` : ''}. We wait for your signature on ${what}.` : `Work on ${name(d)} must start by ${by}${launch ? ` to have its planned time before your launch on ${launch}` : ''}. We wait for your signature on ${what}.`,
        'Sign and pay the deposit on one page. Work starts once the deposit is paid.'],
      facts: [['Reference', num(d)], ['Start by', by], ['Your launch', launch], ...(d.accepted ? [] : [['Open until', longDate(d.expires_at)] as [string, unknown]])], cta: ['Open and sign', proposalUrl(d, c)], after: ['Did your dates change? Reply to this email and we plan new ones.'] });
  },
  proposal_expired: (d, c) => mail(d, c, { subject: `Your proposal for ${short(name(d))} has closed`, title: 'Your proposal has closed', preview: 'Ask for a fresh one in one press.',
    lines: [`Your proposal for ${name(d)} passed its date, so we have closed it.`, 'You owe nothing. Still interested? Open it and press the button to ask for a fresh proposal, or reply to this email.'], facts: [['Reference', num(d)]],
    ...(s(d.token) ? { cta: ['Ask for a fresh proposal', proposalUrl(d, c)] as [string, string] } : {}) }),
  // a sent proposal changed: the same link, the next version
  proposal_updated: (d, c) => mail(d, c, { subject: `Your proposal for ${short(name(d))} has changed`, title: 'Your proposal has changed', preview: `The total is now ${money(d.total_cents, d.currency)}.`,
    lines: [...(s(d.message) ? [s(d.message)] : []), `We changed the proposal for ${name(d)}. Your link is the same and shows the new version. The version before can no longer be signed.`],
    facts: [['Reference', num(d)], ['Total before', money(d.was_cents, d.was_currency ?? d.currency)], ['Total now', money(d.total_cents, d.currency)], ['Deposit to start', money(d.deposit_cents, d.currency)], ['Open until', longDate(d.expires_at)]],
    cta: ['Open the new version', proposalUrl(d, c)], after: ['Questions about the change? Reply to this email.'] }),
  proposal_withdrawn: (d, c) => mail(d, c, { subject: `We withdrew the proposal for ${short(name(d))}`, title: 'Proposal withdrawn', preview: 'A new one follows if the plan changes.',
    lines: [`We have withdrawn the proposal for ${name(d)}.`, ...(s(d.reason) ? [`Why: ${s(d.reason)}`] : []), 'If we agreed a new plan with you, the new proposal follows in a separate email.'], facts: [['Reference', num(d)]] }),
  proposal_accepted: (d, c) => mail(d, c, { subject: `Welcome aboard: ${short(name(d))} is booked`, title: 'Your project is booked', preview: 'Sign the statement of work and pay the deposit to start.',
    lines: [`Thank you for accepting our proposal. ${name(d)} is booked with us as project ${num(d)}.`,
      'If you have not finished yet, sign the statement of work and pay the deposit on your proposal page. Work starts once the deposit is paid.',
      'Your client account follows the project from here: milestones, invoices, your signed documents and messages with the team. Sign in with this email address; we send you a one-time link each time.'],
    cta: ['Open my account', `${c.appUrl}/account`] }),
  sow_signed: (d, c) => mail(d, c, { subject: `Signed: statement of work ${num(d)}`, title: 'Your statement of work is signed', preview: d.outside_on ? 'The signed copy is in your account.' : 'A certified copy is in your account.',
    lines: [d.outside_on ? `We have your statement of work for ${name(d)}, signed on ${longDate(d.outside_on)}. It counts as signed, and the signed copy is kept in your client account under Documents.`
      : `Your statement of work for ${name(d)} is signed. A certified copy, with the record of your signature, is kept in your client account under Documents.`, 'Next step: the deposit. Work starts once it is paid.'],
    cta: ['Open my project', projectUrl(d, c)] }),
  // ---- the client: money
  invoice_ready: (d, c) => mail(d, c, { subject: `Invoice ${s(d.invoice)} for ${short(name(d))}`, title: 'A new invoice', preview: `${money(d.amount_cents, d.currency)} due.`,
    lines: [d.project_id ? `There is a new invoice on ${name(d)}.` : `Here is your invoice from TokenRocket for ${name(d)}.`], facts: [['Invoice', s(d.invoice)], ['For', s(d.label)], ['Amount', money(d.amount_cents, d.currency)], ['Due', s(d.due_on) ? longDate(d.due_on) : '']],
    cta: ['View and pay', projectUrl(d, c)], after: !d.project_id ? ['The button opens your payment page. Pick the coin and network, and send the exact amount shown to the address shown. You need no account.', 'Keep this email: the link stays yours until the invoice is paid.'] : ['Pay in crypto from your account: pick the coin and network, and send the exact amount shown to the address shown.'] }),
  payment_receipt: (d, c) => mail(d, c, { subject: `Receipt: ${money(d.amount_cents, d.currency)} for ${num(d)}`, title: 'Payment received', preview: 'Thank you. Your receipt is below.',
    lines: [d.kind === 'deposit' ? `Thank you. Your deposit for ${name(d)} is confirmed on the network, so the work starts now. Your milestone dates count from today.` : `Thank you. Your payment for ${name(d)} is confirmed on the network.`],
    facts: [['Invoice', s(d.invoice)], ['For', s(d.label)], ['Paid', money(d.amount_cents, d.currency)], ...paidLines(d)], cta: [openIt(d), projectUrl(d, c)],
    after: [d.project_id ? 'A PDF of the invoice is in your account any time you need it.' : 'Sign in with this email address on our site to download the invoice as a PDF.'] }),
  // Finance corrected a payment and pressed Email the client (0163); what: void, move, split, or part (the rest went to somebody else's invoice, not named)
  payment_corrected: (d, c) => mail(d, c, { subject: `A correction on invoice ${s(d.invoice)}`, title: 'We corrected a payment', preview: Number(d.due_cents) > 0 ? `${money(d.due_cents, d.currency)} is due on ${s(d.invoice)}.` : 'Your balance is right again.',
    lines: [s(d.to_invoice) ? `We recorded ${money(d.amount_cents, d.currency)} on invoice ${s(d.invoice)} that belongs to your invoice ${s(d.to_invoice)}. We moved it there.` : `We recorded ${money(d.amount_cents, d.currency)} on invoice ${s(d.invoice)} by mistake. We took it off. Nothing was sent or charged.`,
      ...(d.receipt ? [`Please ignore the receipt we sent you for ${s(d.invoice)}.`] : []), 'We are sorry for the mix-up. Reply to this email if something looks wrong.'],
    facts: [[`Due on ${s(d.invoice)}`, money(d.due_cents, d.currency)], ...(s(d.to_invoice) ? [[`Due on ${s(d.to_invoice)}`, money(d.to_due_cents, d.currency)] as [string, unknown]] : [])], cta: [openIt(d), projectUrl(d, c)] }),
  crypto_awaiting: (d, c) => mail(d, c, { subject: `How to pay ${s(d.invoice)}: ${s(d.amount)} ${s(d.coin)}`, title: 'Your payment details', preview: `Send ${s(d.amount)} ${s(d.coin)} on ${chainName(d.chain)}.`,
    lines: [`To pay invoice ${s(d.invoice)} for ${name(d)}, send exactly the amount below to the address below, on the network shown.`, `The amount is held until ${stop(timeOf(d.expires_at))} After that, open the invoice again for a fresh amount.`],
    facts: [['Amount', `${s(d.amount)} ${s(d.coin)}`], ['Network', chainName(d.chain)], ['Address', s(d.address)], ['Invoice', s(d.invoice)], ['Invoice amount', money(d.amount_cents, d.currency)]],
    cta: ['Open the payment page', projectUrl(d, c)], after: ['Only send this coin on this network: a transfer on another network can be lost. Check the address in the payment page before you send.', 'We email you as soon as we see the transfer, and again when it is confirmed.'] }),
  crypto_seen: (d, c) => mail(d, c, { subject: `We see your transfer for ${s(d.invoice)}`, title: 'Transfer on its way', preview: 'It is confirming on the network.',
    lines: [`We see your transfer of ${s(d.received)} ${s(d.coin)} on ${chainName(d.chain)} for invoice ${s(d.invoice)}.`, `It counts as paid after ${s(d.confirmations)} network confirmations. You do not need to do anything: we email your receipt then.`],
    facts: [['Transaction', s(d.tx_hash)]], cta: ['Follow it', projectUrl(d, c)] }),
  crypto_underpaid: (d, c) => mail(d, c, { subject: `Part of ${s(d.invoice)} is still due`, title: 'We received less than the amount asked', preview: `${money(d.amount_cents, d.currency)} is still due.`,
    lines: [`We received ${s(d.received)} ${s(d.coin)} for invoice ${s(d.invoice)}, less than the ${s(d.expected)} asked. A wallet or exchange may have taken its fee from the amount.`,
      'We credited what arrived. Open the invoice and pick a coin for a fresh amount for the rest.'],
    facts: [['Credited', money(d.credited_cents, d.currency)], ['Still due', money(d.amount_cents, d.currency)], ['Transaction', s(d.tx_hash)]], cta: ['Pay the rest', projectUrl(d, c)] }),
  crypto_overpaid: (d, c) => mail(d, c, { subject: `You sent more than asked for ${s(d.invoice)}`, title: 'We received more than the amount asked', preview: 'We will be in touch about the extra.',
    lines: [`We received ${s(d.received)} ${s(d.coin)} for invoice ${s(d.invoice)}, more than the ${s(d.expected)} asked. Thank you: the invoice is covered.`,
      'Our finance team will write to you about the extra: we send it back to an address you give us, or keep it toward your next invoice if you prefer.'],
    facts: [['Transaction', s(d.tx_hash)]], cta: [openIt(d), projectUrl(d, c)] }),
  crypto_quote_expired: (d, c) => mail(d, c, { subject: `The amount for ${s(d.invoice)} has expired`, title: 'Your held amount expired', preview: 'Open the invoice for a fresh amount.',
    lines: [`The amount we held for invoice ${s(d.invoice)} (${s(d.amount)} ${s(d.coin)}) has expired before we saw a transfer.`, 'If you already sent it, it still reaches us and we email you when we see it. If not, open the invoice for a fresh amount at today\'s rate.'],
    facts: [['Invoice amount', money(d.amount_cents, d.currency)]], cta: ['Get a fresh amount', projectUrl(d, c)] }),
  crypto_dropped: (d, c) => mail(d, c, { subject: `The transfer for ${s(d.invoice)} did not complete`, title: 'Your transfer did not complete', preview: 'It left the network, so it did not count. Open the invoice to pay again.',
    lines: [`The transfer we saw for invoice ${s(d.invoice)} on ${chainName(d.chain)} was replaced or dropped by the network before it was confirmed, so it does not count as a payment.`,
      'Check your wallet first: the coins are normally still there. If they left your wallet, reply to this email and do not pay again. If they are still with you, open the invoice for a fresh amount.'],
    facts: [['Invoice', s(d.invoice)], ['Still due', money(d.amount_cents, d.currency)], ['Transaction', s(d.tx_hash)]], cta: ['Pay again', projectUrl(d, c)] }),
  refund_issued: (d, c) => mail(d, c, { subject: `Refund on ${num(d)}: ${money(d.amount_cents, d.currency)}`, title: 'Refund sent', preview: 'It is on the network now.',
    lines: [`We have sent a refund of ${money(d.amount_cents, d.currency)}${s(d.amount) ? ` (${s(d.amount)} ${s(d.coin)})` : ` in ${s(d.coin)}`} on ${chainName(d.chain)} to the address you gave us.`, 'It usually arrives within minutes. The transaction is below so you can follow it.'],
    facts: [['Invoice', s(d.invoice)], ['To', s(d.to_address)], ['Transaction', s(d.tx_hash)]], cta: [openIt(d), projectUrl(d, c)] }),
  balance_overdue: (d, c) => mail(d, c, { subject: `Invoice ${s(d.invoice)} is past its due date`, title: 'An invoice is overdue', preview: `${money(d.amount_cents, d.currency)} was due on ${longDate(d.due_on)}.`,
    lines: [`Invoice ${s(d.invoice)} for ${name(d)} was due on ${longDate(d.due_on)} and is still open.`, 'If your transfer is already on its way, thank you and ignore this email. If something is wrong with it, reply and we sort it out.'],
    facts: [['Invoice', s(d.invoice)], ['For', s(d.label)], ['Still due', money(d.amount_cents, d.currency)]], cta: ['Pay now', projectUrl(d, c)] }),
  invoice_credited: (d, c) => mail(d, c, { subject: `We lowered invoice ${s(d.invoice)}`, title: 'Your invoice is lower', preview: Number(d.due_cents) > 0 ? `${money(d.due_cents, d.currency)} is due now.` : 'Nothing is due any more.',
    lines: [`We took ${money(d.amount_cents, d.currency)} off invoice ${s(d.invoice)} for ${name(d)}.`, `Why: ${s(d.reason)}`], facts: [['Still due', money(d.due_cents, d.currency)]], cta: [Number(d.due_cents) > 0 ? 'View and pay' : openIt(d), projectUrl(d, c)] }),
  payment_reminder: (d, c) => mail(d, c, { subject: `A reminder: invoice ${s(d.invoice)} is open`, title: 'An invoice is open', preview: `${money(d.amount_cents, d.currency)} ${d.overdue ? 'was' : 'is'} due on ${longDate(d.due_on)}.`,
    lines: [`A short reminder: invoice ${s(d.invoice)} for ${name(d)} ${d.overdue ? 'was' : 'is'} due on ${longDate(d.due_on)}.`, 'If your transfer is already on its way, thank you and ignore this email. If something is wrong with the invoice, reply and we sort it out.'],
    facts: [['Invoice', s(d.invoice)], ['For', s(d.label)], ['Still due', money(d.amount_cents, d.currency)]], cta: ['Pay now', projectUrl(d, c)] }),
  // ---- the client: the project's moments
  scope_change_quoted: (d, c) => mail(d, c, { subject: `A change to ${short(name(d))} is ready for your answer`, title: 'Your change is priced', preview: 'Accept or decline it in your account.',
    lines: [`We priced the change to ${name(d)}: "${s(d.change)}"`, ...(s(d.answer) ? [s(d.answer)] : []), Number(d.amount_cents) < 0 ? 'Nothing changes until you accept it. Then the price goes down: it comes off what is still open, and what you already paid above the new price goes back to you once a person approves it.' : 'Nothing changes until you accept it. Accepting adds the change to the price.'],
    facts: [['Price', Number(d.amount_cents) ? changePrice(Number(d.amount_cents), s(d.currency)) : 'No charge'], ['Effect on dates', d.weeks ? `${s(d.weeks)} week(s) more` : 'None'], ['Answer by', s(d.answer_by) ? longDate(d.answer_by) : '']],
    cta: ['Answer the change', projectUrl(d, c)] }),
  scope_change_reminder: (d, c) => mail(d, c, { subject: `Answer the change to ${short(name(d))} by ${longDate(d.answer_by)}`, title: 'The price waits for your answer', preview: `It closes after ${longDate(d.answer_by)}.`,
    lines: [`We priced a change to ${name(d)}: "${s(d.change)}"`, `The price holds until ${longDate(d.answer_by)}. After that day it closes and nothing changes in your project.`],
    facts: [['Price', Number(d.amount_cents) ? changePrice(Number(d.amount_cents), s(d.currency)) : 'No charge'], ['Effect on dates', d.weeks ? `${s(d.weeks)} week(s) more` : 'None']],
    cta: ['Answer the change', projectUrl(d, c)] }),
  scope_change_expired: (d, c) => mail(d, c, { subject: `The price of a change to ${short(name(d))} has closed`, title: 'The price has closed', preview: 'Your project goes on as it was.',
    lines: [`We had no answer on the change to ${name(d)}: "${s(d.change)}"`, 'The price has closed. Your project goes on as it was and you owe nothing for it. Still want it? Write to us on your project page and we price it again.'],
    cta: ['Open my project', projectUrl(d, c)] }),
  project_price_changed: (d, c) => mail(d, c, { subject: `The price of ${short(name(d))} has changed`, title: 'The price has changed', preview: `It is now ${money(d.price_cents, d.currency)}.`,
    lines: [`You accepted a change to ${name(d)}: "${s(d.change)}"`, Number(d.back_cents) > 0 ? `You paid more than the new price, so ${money(d.back_cents, d.currency)} goes back to you. We write to you to ask for your address, and a person approves it first.`
      : Number(d.due_cents) > 0 ? 'What is still due is below. Pay it from your project.' : 'There is nothing to pay now.'],
    facts: [['Change', changePrice(Number(d.change_cents), s(d.currency))], ['Price now', money(d.price_cents, d.currency)], ['Still to pay now', Number(d.due_cents) > 0 ? money(d.due_cents, d.currency) : ''], ['Going back to you', Number(d.back_cents) > 0 ? money(d.back_cents, d.currency) : ''],
      ['Invoiced on delivery', Number(d.later_cents) > 0 ? money(d.later_cents, d.currency) : '']],
    cta: [Number(d.due_cents) > 0 ? 'See it and pay' : 'Open my project', projectUrl(d, c)] }),
  milestone_done: (d, c) => mail(d, c, { subject: `Done: ${short(d.milestone)} on ${short(name(d))}`, title: 'A milestone is done', preview: s(d.milestone),
    lines: [`We have finished "${s(d.milestone)}" on ${name(d)}.`, ...(s(d.note) ? [s(d.note)] : [])], cta: ['See the project', projectUrl(d, c)] }),
  deliverable_ready: (d, c) => mail(d, c, { subject: `Ready for your approval: ${short(d.milestone)}`, title: 'A deliverable needs your approval', preview: 'Approve it or tell us what to change.',
    lines: [`"${s(d.milestone)}" on ${name(d)} is ready for you to review.`, ...(s(d.note) ? [s(d.note)] : []), 'Approve it in your account, or tell us what to change and we rework it.'],
    cta: ['Review it', projectUrl(d, c)] }),
  project_started: (d, c) => mail(d, c, { subject: `Work on ${short(name(d))} has started`, title: 'Work has started', preview: 'Follow each milestone in your account.',
    lines: [`Work on ${name(d)} is under way.${s(d.owner) ? ` ${s(d.owner)} leads it and is your contact.` : ''}`, 'Each milestone, deliverable and message is in your account as it happens.'], cta: ['Open my project', projectUrl(d, c)] }),
  project_delivered: (d, c) => mail(d, c, { subject: `${short(name(d))} is delivered`, title: 'Your project is delivered', preview: 'Thank you for working with us.',
    lines: [`Every milestone of ${name(d)} is delivered. Thank you for working with us.`, 'If a balance is due, its invoice is in your account. Want to keep the momentum going after launch? Reply and we plan the next stage with you.'],
    cta: ['Open my project', projectUrl(d, c)] }),
  project_step_corrected: (d, c) => mail(d, c, { subject: `A correction on ${short(name(d))}`, title: 'We corrected your project', preview: short(d.say, 90),
    lines: [`We changed ${s(d.milestone) ? `"${s(d.milestone)}"` : 'a step'} on ${name(d)}.`, s(d.say), 'Your project page shows where the work stands now.'], cta: ['See the project', projectUrl(d, c)] }),
  project_cancelled: (d, c) => mail(d, c, { subject: `${short(name(d))} is cancelled`, title: 'Your project is cancelled', preview: 'What happens to payments is set out in your statement of work.',
    lines: [`Project ${num(d)} (${name(d)}) is cancelled.`, ...(s(d.reason) ? [`Reason: ${s(d.reason)}`] : []), 'Open invoices are voided. Any refund due under your statement of work follows in a separate email.'],
    cta: ['Open my account', `${c.appUrl}/account`] }),
  client_staff_message: (d, c) => mail(d, c, { subject: `New message on ${short(name(d))}`, title: `${s(d.from) || 'Your team'} wrote to you`, preview: s(d.message).slice(0, 90),
    lines: [s(d.message)], cta: ['Reply in my account', projectUrl(d, c)], after: ['Replies in your account keep the whole project in one place.'] }),
  // REQ-029: staff remind the client of details to check (once a day at most); the list is the data checks' own words
  client_data_check: (d, c) => mail(d, c, { subject: 'A detail to check on your TokenRocket account', title: 'Please check a detail', preview: 'It keeps your invoices and your project on time.',
    lines: ['Please check this on your account:'], list: (Array.isArray(d.check_items) ? d.check_items.map(s) : [s(d.check_items)]).filter(Boolean),
    cta: ['Open my profile', `${c.appUrl}/account/profile`], after: ['If it is already right, reply to this email and tell us.'] }),
  // ---- the client account
  client_sign_in_link: (d, c) => mail(d, c, { subject: 'Your TokenRocket sign-in link', title: 'Sign in to your account', preview: `The link works once, for ${s(d.minutes) || '20'} minutes.`,
    lines: ['Press the button to sign in to your TokenRocket client account.'], cta: ['Sign in', `${c.appUrl}/account/verify?t=${encodeURIComponent(s(d.token))}`],
    after: [`The link works once, for ${s(d.minutes) || '20'} minutes. If you did not ask for it, ignore this email: nobody can sign in without it.`] }),
  account_security_notice: (d, c) => {
    const what = s(d.event) === 'second_contact' ? 'The second contact on your account was changed.' : s(d.event) === 'delete_asked' ? 'Someone asked to delete your account.' : 'Someone signed in to your account.';
    return mail(d, c, { subject: 'Security notice for your TokenRocket account', title: 'A change on your account', preview: what, lines: [what, `It happened on ${stop(timeOf(d.at))}`,
      'If this was you, nothing more to do. If it was not, reply to this email at once and we lock the account.'], cta: ['Open my account', `${c.appUrl}/account`] });
  },
  client_joined: (d, c) => mail(d, c, { subject: 'Your two TokenRocket accounts are now one', title: 'Your accounts are joined', preview: 'Every project is in one account.',
    lines: [`You had two accounts with us. We joined the one with the address ${s(d.other)} into this one. Your projects, invoices, documents and messages are all here.`, `Sign in with ${s(d.email)} as before. We sent a link to the other address too: once you press it, that address signs in to this account as well.`],
    cta: ['Open my account', `${c.appUrl}/account`], after: ['Was this not you, or are these not both yours? Reply to this email at once and we put it right.'] }),
  client_join_confirm: (d, c) => mail(d, c, { subject: d.first === false ? 'Confirm this address for your TokenRocket account' : 'Your two TokenRocket accounts are now one', title: 'Confirm this address', preview: 'One press, and this address signs in too.',
    lines: [`You had two accounts with us. They are now one, with the address ${s(d.other)}. Everything from the account with this address is there.`, 'To sign in with this address too, confirm it with the button. Until then it does not open the account.'],
    cta: ['Confirm this address', `${c.appUrl}/account/join?t=${encodeURIComponent(s(d.token))}`], after: [`The link works once, for ${s(d.days) || '7'} days. If these are not both your accounts, do not press it: reply to this email and we put it right.`] }),
  client_delete_confirm: (d, c) => mail(d, c, { subject: 'Confirm: delete your TokenRocket account', title: 'Delete your account', preview: `The link works once, for ${s(d.minutes) || '20'} minutes.`,
    lines: ['You asked to delete your TokenRocket client account. Press the button to delete it now. This cannot be undone.', 'We remove your email address, phone, second contact, sign-in, phone alerts, choices and the files you sent us. We keep invoices, payments and signed statements of work, as the law requires.'],
    cta: ['Delete my account', `${c.appUrl}/account/delete?t=${encodeURIComponent(s(d.token))}`],
    after: [`The link works once, for ${s(d.minutes) || '20'} minutes. If you did not ask for this, ignore this email: your account stays as it is.`] }),
  client_deleted: (d, c) => mail(d, c, { subject: 'Your TokenRocket account is deleted', title: 'Your account is deleted', preview: 'You are signed out everywhere.',
    lines: ['Your TokenRocket client account is deleted and you are signed out on every device.', d.kept ? 'We keep your invoices, payments and signed statements of work with your billing name, as the law requires. Everything else about you is removed.' : 'Your personal details are removed.',
      'This is the last email we send to this address. To work with us again, send a new enquiry.'], cta: ['Start a project', `${c.appUrl}/contact`] }),
  // ---- staff
  staff_proposal_accepted: (d, c) => mail(d, c, { hello: false, subject: `Accepted: ${num(d)} ${short(name(d))}`, title: `Proposal accepted: ${num(d)}`, preview: 'The project is booked.',
    lines: ['The client accepted the proposal. The project is booked; the statement of work and the deposit follow on the same page.', 'An Admin assigns the delivery lead.'],
    facts: [['Project', name(d)], ['Total', money(d.total_cents, d.currency)]], cta: ['Open the project', staffUrl(d, c)] }),
  staff_payment_received: (d, c) => mail(d, c, { hello: false, subject: `Paid: ${s(d.invoice)} ${money(d.amount_cents, d.currency)}`, title: 'Payment received', preview: `${s(d.invoice)} is paid.`,
    lines: [`Invoice ${s(d.invoice)} on ${num(d)} is paid in full.`], facts: [['For', s(d.label)], ['Amount', money(d.amount_cents, d.currency)]], cta: ['Open the project', staffUrl(d, c)] }),
  staff_approval_needed: (d, c) => mail(d, c, { hello: false, subject: `Refund waits for approval: ${s(d.invoice)}`, title: 'A refund needs an Admin', preview: 'It is above the Finance limit.',
    lines: ['A refund above the Finance limit waits for an Admin other than the person who asked. Once approved, it is sent from the wallet by hand and its hash recorded.'], facts: [['Project', num(d)], ['Amount', money(d.amount_cents, d.currency)], ['In', `${s(d.coin)} on ${chainName(d.chain)}`], ['Reason', s(d.reason)]],
    cta: ['Open approvals', `${c.appUrl}/staff/approvals`] }),
  report_ready: (d, c) => mail(d, c, { subject: `${s(d.correction) ? 'Corrected results' : 'Results'} for ${name(d)}, week of ${longDate(d.week_start)}`, title: s(d.correction) ? 'We corrected your results report' : 'Your weekly results are ready', preview: s(d.correction) ? 'What changed and why is below.' : 'The figures, where each one comes from, and what is next.',
    lines: s(d.correction) ? [`We corrected the results report for ${name(d)}, week of ${longDate(d.week_start)}.`, `What changed: ${s(d.correction)}`] : [`The results report for ${name(d)} is in your account: the figures for the week, where each one comes from, and what we do next.`],
    facts: [['Week of', longDate(d.week_start)]], cta: ['Open the report', `${projectUrl(d, c)}/reports?week=${encodeURIComponent(s(d.week_start).slice(0, 10))}`], after: ['A question about a figure? Write to us on the project page.'] }),
  case_study_ready: (d, c) => mail(d, c, { subject: `May we share the story of ${name(d)}?`, title: 'A case study for you to check', preview: 'Nothing is published unless you approve it.',
    lines: [`We wrote a short case study about ${name(d)} and would like to put it on our site.`, 'Read it, change any words you like, and choose to be named or to stay anonymous. Nothing is published unless you approve it, and you can withdraw it later from the same link.'],
    facts: [['Title', s(d.title)]], cta: ['Read and answer', `${c.appUrl}/approve/${encodeURIComponent(s(d.case_token))}`], after: ['No is a fine answer. It changes nothing about our work with you.'] }),
  staff_case_study_answered: (d, c) => { const did = d.answer === 'approve' ? 'approved' : d.answer === 'withdraw' ? 'withdrew' : 'declined'; return mail(d, c, { hello: false, subject: `Case study ${did === 'withdrew' ? 'withdrawn' : did}: ${num(d)}`, title: `The client ${did} the case study`, preview: `${num(d)}: ${did}.`,
    lines: [did === 'approved' ? 'The client approved the text. An Admin can publish it now.' : did === 'withdrew' ? 'The client withdrew the case study. It is off the site.' : 'The client declined. Nothing is published.'],
    facts: [['Project', num(d)], ['Their note', s(d.note)]], cta: ['Open the case study', `${c.appUrl}/staff/case-studies/${encodeURIComponent(s(d.case_id))}`] }); },
  review_request: (d, c) => mail(d, c, { subject: `How did ${short(name(d))} go?`, title: 'Tell us how it went', preview: 'One rating and a few words. It takes a minute.',
    lines: [`${name(d)} is delivered. A short review helps us do better and helps the next team decide.`, 'Choose a rating and, if you like, write a few words. You decide whether your name is shown.'],
    cta: ['Write my review', `${c.appUrl}/review/${encodeURIComponent(s(d.review_token))}`], after: ['If something went wrong, write on your project page first and we put it right.'] }),
  staff_review_received: (d, c) => mail(d, c, { hello: false, subject: `New ${s(d.rating)} star review on ${num(d)}`, title: 'A client wrote a review', preview: `${s(d.rating)} out of 5 on ${num(d)}.`,
    lines: [`${s(d.rating)} out of 5 on ${num(d)}.`, Number(d.rating) <= 3 ? 'The rating is low. Reach out to the client today and note what you learn.' : 'An Admin publishes or hides it.'], cta: ['Open reviews', `${c.appUrl}/staff/reviews`] }),
  referral_reward_owed: (d, c) => mail(d, c, { subject: 'A reward is on its way to you', title: 'Your referral paid off', preview: money(d.amount_cents, d.currency),
    lines: [`The team you sent us, ${s(d.referred) || 'your referral'}, has paid. Your reward is recorded.`, 'We send it by hand and email you again when it is sent.'], facts: [['Reward', money(d.amount_cents, d.currency)]],
    cta: ['See my rewards', `${c.appUrl}/account/rewards`] }),
  referral_reward_paid: (d, c) => mail(d, c, { subject: 'Your reward was sent', title: 'Your reward was sent', preview: money(d.amount_cents, d.currency),
    lines: ['We sent your referral reward. Thank you for recommending us.'], facts: [['Reward', money(d.amount_cents, d.currency)]], cta: ['See my rewards', `${c.appUrl}/account/rewards`] }),
  staff_client_message: (d, c) => mail(d, c, { hello: false, subject: `Client message on ${num(d)}`, title: `The client wrote on ${num(d)}`, preview: s(d.message).slice(0, 90),
    lines: [s(d.message)], cta: ['Answer in the portal', staffUrl(d, c)] }),
  staff_change_request: (d, c) => mail(d, c, { hello: false, subject: `Change asked on ${num(d)}`, title: 'The client asked for a change', preview: 'Price it in the portal.',
    lines: [`"${s(d.change)}"`, 'Price it (or say no charge) in the project page; the client accepts or declines it there.'], cta: ['Price the change', staffUrl(d, c)] }),
  staff_change_answered: (d, c) => mail(d, c, { hello: false, subject: `Change ${d.accepted === true ? 'accepted' : 'declined'} on ${num(d)}`, title: `The client ${d.accepted === true ? 'accepted' : 'declined'} a change`, preview: s(d.change).slice(0, 90),
    lines: [`"${s(d.change)}"`, d.accepted === true ? 'Accepted. Its invoice, if it has a price, is issued.' : 'Declined. The plan stays as it was.'], cta: ['Open the project', staffUrl(d, c)] }),
  staff_milestone_answered: (d, c) => mail(d, c, { hello: false, subject: `${d.approved === true ? 'Approved' : 'Changes asked'}: ${short(d.milestone)}`, title: d.approved === true ? 'A deliverable is approved' : 'The client asked for changes',
    preview: `${s(d.milestone)} on ${num(d)}`, lines: [`${s(d.milestone)} on ${num(d)}.`, ...(s(d.note) ? [`The client wrote: "${s(d.note)}"`] : [])], cta: ['Open the project', staffUrl(d, c)] }),
  // ---- documents to sign (0118). The link is private to one person; the place names are the kit's (kit sign-docs)
  document_to_sign: (d, c) => mail(d, c, { subject: `Please sign ${num(d)}: ${short(d.title)}`, title: 'A document for you to sign', preview: `Read it, fill in your places and sign by ${s(d.due_on)}.`,
    lines: ['Please read this document, fill in your places and sign it. It works on a phone or a computer.'], facts: [['Document', s(d.title)], ['Number', num(d)], ['Sign by', s(d.due_on)]],
    cta: ['Read and sign', s(d.url)], after: ['This link is private to you. Please do not forward it. Questions? Reply to this email.'] }),
  document_reminder: (d, c) => mail(d, c, { subject: `Reminder: please sign ${num(d)}`, title: 'Your document is still waiting', preview: `It waits for you until ${s(d.due_on)}.`,
    lines: ['This document still needs your signature.'], facts: [['Document', s(d.title)], ['Number', num(d)], ['Sign by', s(d.due_on)]],
    cta: ['Read and sign', s(d.url)], after: ['This link is private to you. Not the right person? Reply to this email.'] }),
  document_signed: (d, c) => mail(d, c, { subject: `Signed: ${num(d)}, ${short(d.title)}`, title: 'Signed, thank you', preview: 'The signed copy is ready to download.',
    lines: ['Everyone has signed, and the signed copy is ready. Its last page is the certificate: who signed, when and how.'], facts: [['Document', s(d.title)], ['Number', num(d)]],
    cta: ['Download the signed PDF', s(d.url)], after: ['The link works for 60 days. Save the PDF with your papers.'] }),
  document_withdrawn: (d, c) => mail(d, c, { subject: `Withdrawn: ${num(d)}, ${short(d.title)}`, title: 'This document does not go ahead', preview: 'You signed it, but it does not go ahead.',
    lines: ['You signed this document, and we have withdrawn it before everyone signed. It does not bind you or us.'], facts: [['Document', s(d.title)], ['Number', num(d)], ['Why', s(d.note)]],
    after: ['You do not have to do anything. Questions? Reply to this email.'] }),
  staff_document_signed: (d, c) => mail(d, c, { subject: `Signed: ${num(d)}, ${short(d.title)}`, title: 'A document is signed', preview: 'The signed PDF is on its page.',
    lines: ['Everyone has signed. The PDF and its certificate are on its page.'], facts: [['Document', s(d.title)], ['Number', num(d)]], cta: ['Open the document', s(d.url)] }),
  staff_digest: (d, c) => {
    const role = s(d.role);
    const all: Record<string, Array<[string, unknown]>> = {
      sales: [['Open leads', d.open_leads], ['Leads with no owner', d.unassigned], ['Proposals out', d.proposals_out], ['Proposals closing in 2 days', d.proposals_expiring], ['Accepted in the last day', d.accepted_yesterday]],
      delivery: [['Projects live', d.projects_live], ['Milestones due this week', d.milestones_week], ['Milestones late', d.milestones_late], ['Waiting for the client', d.waiting_client], ['Changes to price', d.changes_asked]],
      finance: [['Invoices open', d.invoices_open], ['Invoices overdue', d.invoices_overdue], ['Paid in the last day', d.paid_yesterday], ['Refunds waiting', d.refunds_waiting]]
    };
    const facts = role === 'admin' ? [...all.sales!, ...all.delivery!, ...all.finance!, ['Open to-dos', d.todos_open] as [string, unknown]] : all[role] ?? [];
    return mail(d, c, { subject: `Your TokenRocket day: ${longDate(d.day)}`, title: 'Your daily digest', preview: 'What needs you today.', lines: ['Here is what is waiting today.'],
      facts: facts.map(([k, v]) => [k, String(v ?? 0)]), cta: ['Open the portal', `${c.appUrl}/staff`] });
  },
  // 0166: the calendar file goes with it (src/server/invite-ics.ts). The subject names the project only, never the client.
  staff_calendar_invite: (d, c) => {
    const gone = d.method === 'CANCEL', was = s(d.was), what = d.kind === 'start' ? 'project starts' : 'milestone due';
    return mail(d, c, { subject: `${gone ? 'Cancelled' : was ? 'Moved' : Number(d.sequence) ? 'Changed' : 'In your calendar'}: ${short(d.project_name)}, ${what} ${longDate(d.on)}`,
      title: gone ? 'This day is off your calendar' : was ? 'A project day moved' : Number(d.sequence) ? 'A project day changed' : 'A project day for your calendar', preview: `${s(d.project_name)}, ${longDate(d.on)}.`,
      lines: [gone ? s(d.why) || 'It is not planned any more.' : 'The calendar file is attached. Most mail apps offer to add it by themselves.'],
      facts: [['Project', s(d.project_name)], ['What', d.kind === 'start' ? 'The project starts' : s(d.title)], ['Day', longDate(d.on)], ['It was', was ? longDate(was) : '']], cta: ['Open the project', `${c.appUrl}/staff/projects/${s(d.project_id)}`],
      after: ['You chose calendar invitations. Switch them off under Alerts in the staff portal.'] });
  },
  // 0166: two more digests, for who asked for them. data.lines: [words, number] or [words, cents, currency], never a nought
  staff_evening: (d, c) => mail(d, c, { subject: `Still open today: ${longDate(d.day)}`, title: 'Still open today', preview: 'What is left at the end of the day.', lines: ['This is what is still open at the end of the day.'],
    facts: digestLines(d.lines), cta: ['Open the portal', `${c.appUrl}/staff`], after: [CHOSEN] }),
  staff_weekly: (d, c) => mail(d, c, { subject: `Your week at TokenRocket: ${longDate(d.from)} to ${longDate(d.until)}`, title: 'Your last week', preview: 'Last week in numbers.', lines: [`From Monday, ${longDate(d.from)}, to Sunday, ${longDate(d.until)}.`],
    facts: digestLines(d.lines), cta: ['Open the portal', `${c.appUrl}/staff`], after: [CHOSEN] })
};

const MARKETING = new Set(['game_code_ending', 'client_next_project']);
export const R2_CATEGORIES: Record<string, 'transactional' | 'staff' | 'marketing'> = Object.fromEntries(Object.keys(R2_TEMPLATES).map((k) => [k, MARKETING.has(k) ? 'marketing' : k.startsWith('staff_') ? 'staff' : 'transactional']));
