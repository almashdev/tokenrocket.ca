import { longDate, money } from '../lib/money.ts';
import { button, esc, layout, para, rows, subjectLine, textFooter, type EmailContext, type Rendered } from './theme.ts';

// R2 emails: proposals, the statement of work, invoices and payments, the project's moments, the client account and
// the staff side of each. The data is the notice's facts (app.notice_facts) plus the moment's own values. Every
// email has a button to the one page where the next step is done; staff emails carry no contact details.
type Data = Record<string, unknown>;
const s = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const first = (v: unknown): string => s(v).split(/\s+/)[0] ?? '';
export { money, longDate };
const projectUrl = (d: Data, c: EmailContext) => `${c.appUrl}/account/projects/${encodeURIComponent(s(d.project_id))}`;
const staffUrl = (d: Data, c: EmailContext) => `${c.appUrl}/staff/projects/${encodeURIComponent(s(d.project_id))}`;
const proposalUrl = (d: Data, c: EmailContext) => `${c.appUrl}/proposal/${encodeURIComponent(s(d.token))}`;

interface Mail { subject: string; title: string; preview: string; hello?: boolean; lines: string[]; facts?: Array<[string, unknown]>; cta?: [string, string]; after?: string[] }
/** One email in the theme: plain lines (escaped here), the facts table, one button. */
function mail(d: Data, c: EmailContext, m: Mail): Rendered {
  const hello = m.hello === false ? null : first(d.name) ? `Hi ${first(d.name)},` : 'Hi,';
  const facts = (m.facts ?? []).filter(([, v]) => v !== '' && v !== null && v !== undefined);
  const html = (hello ? para(esc(hello)) : '') + m.lines.map((l) => para(esc(l))).join('') + (facts.length ? rows(facts) : '') + (m.cta ? button(m.cta[0], m.cta[1]) : '') + (m.after ?? []).map((l) => para(esc(l))).join('');
  const text = [...(hello ? [hello, ''] : []), ...m.lines, ...(facts.length ? ['', ...facts.map(([k, v]) => `${k}: ${s(v)}`)] : []), ...(m.cta ? ['', `${m.cta[0]}: ${m.cta[1]}`] : []), ...(m.after?.length ? ['', ...m.after] : []), textFooter(c)].join('\n');
  return { subject: subjectLine(m.subject), html: layout({ title: m.title, preview: m.preview, ctx: c, body: html }), text };
}
const num = (d: Data) => s(d.number), name = (d: Data) => s(d.project_name) || 'your project';

export const R2_TEMPLATES: Record<string, (d: Data, c: EmailContext) => Rendered> = {
  // ---- the client: proposals
  proposal_ready: (d, c) => mail(d, c, { subject: `Your TokenRocket proposal for ${name(d)}`, title: 'Your proposal is ready', preview: `Open it, sign it and pay the deposit on one page.`,
    lines: [`Here is our proposal for ${name(d)}: what we will do, in what order, and the price.`, 'Read it, then accept, sign the statement of work and pay the deposit on the same page. It takes a few minutes.'],
    facts: [['Reference', num(d)], ['Total', money(d.total_cents, d.currency)], ['Deposit to start', money(d.deposit_cents, d.currency)], ['Open until', longDate(d.expires_at)]],
    cta: ['Open my proposal', proposalUrl(d, c)], after: ['Questions about any line? Reply to this email and the person who wrote it answers.'] }),
  proposal_reminder: (d, c) => mail(d, c, { subject: `Your proposal for ${name(d)} is open until ${longDate(d.expires_at)}`, title: 'Your proposal is still open', preview: 'One reminder before it expires.',
    lines: [`Your proposal for ${name(d)} is open until ${longDate(d.expires_at)}. After that date we close it and the price and dates are no longer held.`],
    facts: [['Reference', num(d)], ['Total', money(d.total_cents, d.currency)]], cta: ['Open my proposal', proposalUrl(d, c)], after: ['Need more time or a change? Reply to this email.'] }),
  proposal_expired: (d, c) => mail(d, c, { subject: `Your proposal for ${name(d)} has closed`, title: 'Your proposal has closed', preview: 'Reply and we send a fresh one.',
    lines: [`Your proposal for ${name(d)} passed its date, so we have closed it.`, 'Still interested? Reply to this email and we send a fresh proposal with today\'s plan and dates.'], facts: [['Reference', num(d)]] }),
  proposal_withdrawn: (d, c) => mail(d, c, { subject: `We withdrew the proposal for ${name(d)}`, title: 'Proposal withdrawn', preview: 'A new one follows if the plan changes.',
    lines: [`We have withdrawn the proposal for ${name(d)}.`, ...(s(d.reason) ? [`Why: ${s(d.reason)}`] : []), 'If we agreed a new plan with you, the new proposal follows in a separate email.'], facts: [['Reference', num(d)]] }),
  proposal_accepted: (d, c) => mail(d, c, { subject: `Welcome aboard: ${name(d)} is booked`, title: 'Your project is booked', preview: 'Sign the statement of work and pay the deposit to start.',
    lines: [`Thank you for accepting our proposal. ${name(d)} is booked with us as project ${num(d)}.`,
      'If you have not finished yet, sign the statement of work and pay the deposit on your proposal page. Work starts once the deposit is paid.',
      'Your client account follows the project from here: milestones, invoices, your signed documents and messages with the team. Sign in with this email address; we send you a one-time link each time.'],
    cta: ['Open my account', `${c.appUrl}/account`] }),
  sow_signed: (d, c) => mail(d, c, { subject: `Signed: statement of work ${num(d)}`, title: 'Your statement of work is signed', preview: 'A certified copy is in your account.',
    lines: [`Your statement of work for ${name(d)} is signed. A certified copy, with the record of your signature, is kept in your client account under Documents.`, 'Next step: the deposit. Work starts once it is paid.'],
    cta: ['Open my project', projectUrl(d, c)] }),
  // ---- the client: money
  invoice_ready: (d, c) => mail(d, c, { subject: `Invoice ${s(d.invoice)} for ${name(d)}`, title: 'A new invoice', preview: `${money(d.amount_cents, d.currency)} due.`,
    lines: [`There is a new invoice on ${name(d)}.`], facts: [['Invoice', s(d.invoice)], ['For', s(d.label)], ['Amount', money(d.amount_cents, d.currency)]],
    cta: ['View and pay', projectUrl(d, c)], after: ['You can pay by card in your account. To pay by bank transfer, reply to this email and we send the details.'] }),
  payment_receipt: (d, c) => mail(d, c, { subject: `Receipt: ${money(d.amount_cents, d.currency)} for ${num(d)}`, title: 'Payment received', preview: 'Thank you. Your receipt is below.',
    lines: [d.kind === 'deposit' ? `Thank you. We have your deposit for ${name(d)}, so the work starts now. Your milestone dates count from today.` : `Thank you. We have your payment for ${name(d)}.`],
    facts: [['Invoice', s(d.invoice)], ['For', s(d.label)], ['Paid', money(d.amount_cents, d.currency)]], cta: ['Open my project', projectUrl(d, c)],
    after: ['A PDF of the invoice is in your account any time you need it.'] }),
  payment_failed: (d, c) => mail(d, c, { subject: `Your payment for ${num(d)} did not go through`, title: 'The payment did not go through', preview: 'Nothing was charged. Try again in your account.',
    lines: [`Your card payment for ${name(d)} did not go through, so nothing was charged.`, ...(s(d.error) ? [`What the bank said: ${s(d.error)}`] : []), 'Try again with the same card or another one. Your place in the plan is held meanwhile.'],
    facts: [['Invoice', s(d.invoice)], ['Amount', money(d.amount_cents, d.currency)]], cta: ['Try again', projectUrl(d, c)] }),
  refund_issued: (d, c) => mail(d, c, { subject: `Refund on ${num(d)}: ${money(d.amount_cents, d.currency)}`, title: 'Refund sent', preview: 'It reaches your account in a few business days.',
    lines: ['We have sent a refund for the amount below. A card refund usually shows on your statement within 5 to 10 business days.'],
    facts: [['Invoice', s(d.invoice)], ['Refund', money(d.amount_cents, d.currency)], ['Card', s(d.card) ? `ending ${s(d.card)}` : '']], cta: ['Open my project', projectUrl(d, c)] }),
  balance_overdue: (d, c) => mail(d, c, { subject: `Invoice ${s(d.invoice)} is past its due date`, title: 'An invoice is overdue', preview: `${money(d.amount_cents, d.currency)} was due on ${longDate(d.due_on)}.`,
    lines: [`Invoice ${s(d.invoice)} for ${name(d)} was due on ${longDate(d.due_on)} and is still open.`, 'If it is already on its way, thank you and ignore this email. If something is wrong with it, reply and we sort it out.'],
    facts: [['Invoice', s(d.invoice)], ['For', s(d.label)], ['Still due', money(d.amount_cents, d.currency)]], cta: ['Pay now', projectUrl(d, c)] }),
  // ---- the client: the project's moments
  scope_change_quoted: (d, c) => mail(d, c, { subject: `A change to ${name(d)} is ready for your answer`, title: 'Your change is priced', preview: 'Accept or decline it in your account.',
    lines: [`We priced the change to ${name(d)}: "${s(d.change)}"`, ...(s(d.answer) ? [s(d.answer)] : []), 'Nothing changes until you accept it. Accepting adds an invoice for the change.'],
    facts: [['Price', Number(d.amount_cents) > 0 ? `${money(d.amount_cents, d.currency)} before tax` : 'No charge'], ['Effect on dates', d.weeks ? `${s(d.weeks)} week(s) more` : 'None']],
    cta: ['Answer the change', projectUrl(d, c)] }),
  milestone_done: (d, c) => mail(d, c, { subject: `Done: ${s(d.milestone)} on ${name(d)}`, title: 'A milestone is done', preview: s(d.milestone),
    lines: [`We have finished "${s(d.milestone)}" on ${name(d)}.`, ...(s(d.note) ? [s(d.note)] : [])], cta: ['See the project', projectUrl(d, c)] }),
  deliverable_ready: (d, c) => mail(d, c, { subject: `Ready for your approval: ${s(d.milestone)}`, title: 'A deliverable needs your approval', preview: 'Approve it or tell us what to change.',
    lines: [`"${s(d.milestone)}" on ${name(d)} is ready for you to review.`, ...(s(d.note) ? [s(d.note)] : []), 'Approve it in your account, or tell us what to change and we rework it.'],
    cta: ['Review it', projectUrl(d, c)] }),
  project_started: (d, c) => mail(d, c, { subject: `Work on ${name(d)} has started`, title: 'Work has started', preview: 'Follow each milestone in your account.',
    lines: [`Work on ${name(d)} is under way.${s(d.owner) ? ` ${s(d.owner)} leads it and is your contact.` : ''}`, 'Each milestone, deliverable and message is in your account as it happens.'], cta: ['Open my project', projectUrl(d, c)] }),
  project_delivered: (d, c) => mail(d, c, { subject: `${name(d)} is delivered`, title: 'Your project is delivered', preview: 'Thank you for working with us.',
    lines: [`Every milestone of ${name(d)} is delivered. Thank you for working with us.`, 'If a balance is due, its invoice is in your account. Want to keep the momentum going after launch? Reply and we plan the next stage with you.'],
    cta: ['Open my project', projectUrl(d, c)] }),
  project_cancelled: (d, c) => mail(d, c, { subject: `${name(d)} is cancelled`, title: 'Your project is cancelled', preview: 'What happens to payments is set out in your statement of work.',
    lines: [`Project ${num(d)} (${name(d)}) is cancelled.`, ...(s(d.reason) ? [`Reason: ${s(d.reason)}`] : []), 'Open invoices are voided. Any refund due under your statement of work follows in a separate email.'],
    cta: ['Open my account', `${c.appUrl}/account`] }),
  client_staff_message: (d, c) => mail(d, c, { subject: `New message on ${name(d)}`, title: `${s(d.from) || 'Your team'} wrote to you`, preview: s(d.message).slice(0, 90),
    lines: [s(d.message)], cta: ['Reply in my account', projectUrl(d, c)], after: ['Replies in your account keep the whole project in one place.'] }),
  // ---- the client account
  client_sign_in_link: (d, c) => mail(d, c, { subject: 'Your TokenRocket sign-in link', title: 'Sign in to your account', preview: `The link works once, for ${s(d.minutes) || '20'} minutes.`,
    lines: ['Press the button to sign in to your TokenRocket client account.'], cta: ['Sign in', `${c.appUrl}/account/verify?t=${encodeURIComponent(s(d.token))}`],
    after: [`The link works once, for ${s(d.minutes) || '20'} minutes. If you did not ask for it, ignore this email: nobody can sign in without it.`] }),
  // ---- staff
  staff_proposal_accepted: (d, c) => mail(d, c, { hello: false, subject: `Accepted: ${num(d)} ${name(d)}`, title: `Proposal accepted: ${num(d)}`, preview: 'The project is booked.',
    lines: ['The client accepted the proposal. The project is booked; the statement of work and the deposit follow on the same page.', 'An Admin assigns the delivery lead.'],
    facts: [['Project', name(d)], ['Total', money(d.total_cents, d.currency)]], cta: ['Open the project', staffUrl(d, c)] }),
  staff_payment_received: (d, c) => mail(d, c, { hello: false, subject: `Paid: ${s(d.invoice)} ${money(d.amount_cents, d.currency)}`, title: 'Payment received', preview: `${s(d.invoice)} is paid.`,
    lines: [`Invoice ${s(d.invoice)} on ${num(d)} is paid in full.`], facts: [['For', s(d.label)], ['Amount', money(d.amount_cents, d.currency)]], cta: ['Open the project', staffUrl(d, c)] }),
  staff_payment_failed: (d, c) => mail(d, c, { hello: false, subject: `Card declined: ${s(d.invoice)}`, title: 'A card payment did not go through', preview: 'The client was told how to try again.',
    lines: [`A card payment on ${num(d)} did not go through. The client was emailed a way to try again (and texted when allowed).`], facts: [['Amount', money(d.amount_cents, d.currency)]], cta: ['Open the project', staffUrl(d, c)] }),
  staff_dispute_opened: (d, c) => mail(d, c, { hello: false, subject: `Dispute opened on ${s(d.invoice)}`, title: 'A card payment is disputed', preview: 'Answer it before the evidence date.',
    lines: [`The client's bank opened a dispute on a payment for ${num(d)}. Answer it in the payment provider before the evidence date, with the signed statement of work and the delivery record.`],
    facts: [['Amount', money(d.amount_cents, d.currency)], ['Reason', s(d.reason)], ['Evidence due', longDate(d.evidence_due_at)]], cta: ['Open the project', staffUrl(d, c)] }),
  staff_approval_needed: (d, c) => mail(d, c, { hello: false, subject: `Refund waits for approval: ${s(d.invoice)}`, title: 'A refund needs an Admin', preview: 'It is above the Finance limit.',
    lines: ['A refund above the Finance limit waits for an Admin other than the person who asked.'], facts: [['Project', num(d)], ['Amount', money(d.amount_cents, d.currency)], ['Reason', s(d.reason)]],
    cta: ['Open approvals', `${c.appUrl}/staff/approvals`] }),
  staff_client_message: (d, c) => mail(d, c, { hello: false, subject: `Client message on ${num(d)}`, title: `The client wrote on ${num(d)}`, preview: s(d.message).slice(0, 90),
    lines: [s(d.message)], cta: ['Answer in the portal', staffUrl(d, c)] }),
  staff_change_request: (d, c) => mail(d, c, { hello: false, subject: `Change asked on ${num(d)}`, title: 'The client asked for a change', preview: 'Price it in the portal.',
    lines: [`"${s(d.change)}"`, 'Price it (or say no charge) in the project page; the client accepts or declines it there.'], cta: ['Price the change', staffUrl(d, c)] }),
  staff_change_answered: (d, c) => mail(d, c, { hello: false, subject: `Change ${d.accepted === true ? 'accepted' : 'declined'} on ${num(d)}`, title: `The client ${d.accepted === true ? 'accepted' : 'declined'} a change`, preview: s(d.change).slice(0, 90),
    lines: [`"${s(d.change)}"`, d.accepted === true ? 'Accepted. Its invoice, if it has a price, is issued.' : 'Declined. The plan stays as it was.'], cta: ['Open the project', staffUrl(d, c)] }),
  staff_milestone_answered: (d, c) => mail(d, c, { hello: false, subject: `${d.approved === true ? 'Approved' : 'Changes asked'}: ${s(d.milestone)}`, title: d.approved === true ? 'A deliverable is approved' : 'The client asked for changes',
    preview: `${s(d.milestone)} on ${num(d)}`, lines: [`${s(d.milestone)} on ${num(d)}.`, ...(s(d.note) ? [`The client wrote: "${s(d.note)}"`] : [])], cta: ['Open the project', staffUrl(d, c)] }),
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
  }
};

export const R2_CATEGORIES: Record<string, 'transactional' | 'staff'> = Object.fromEntries(Object.keys(R2_TEMPLATES).map((k) => [k, k.startsWith('staff_') ? 'staff' : 'transactional']));

/** The text that goes with an urgent notice (the shared line: signed with a person's name, never a business name). */
export const URGENT_TEXT: Record<string, (d: Data, appUrl: string) => string> = {
  payment_failed: (d, u) => `Hi ${first(d.name) || 'there'}, your card payment for ${num(d)} did not go through and nothing was charged. You can try again here: ${u}/account/projects/${s(d.project_id)}`,
  balance_overdue: (d, u) => `Hi ${first(d.name) || 'there'}, invoice ${s(d.invoice)} for ${num(d)} is past its due date (${money(d.amount_cents, d.currency)}). Pay or reply here: ${u}/account/projects/${s(d.project_id)}`
};
