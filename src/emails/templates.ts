import { defineTemplates, markTogether } from '@almash/kit/email';
import { bullets, button, esc, layout, para, rows, short, subjectLine, textFooter, type EmailContext, type Rendered } from './theme.ts';
import { R2_CATEGORIES, R2_TEMPLATES } from './r2-templates.ts';

// Every email TokenRocket sends, by catalogue code (emails/catalogue.json). Data comes from the database job; anything
// a visitor typed is escaped in the HTML and stripped of line breaks in the subject.
type Data = Record<string, unknown>;
const s = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
/** A stored code as words: pre-launch is "Pre-launch", 50k-100k "50k to 100k", community-growth "Community growth". */
const inWords = (v: unknown): string => { const t = s(v).replace(/(\d\w*)-(\d)/g, '$1 to $2').replace(/_/g, ' ').replace(/(?<!^pre)-(?=[a-z])/g, ' '); return t.charAt(0).toUpperCase() + t.slice(1); };
const firstName = (v: unknown): string => s(v).split(/\s+/)[0] ?? '';

const R1_TEMPLATES: Record<string, (d: Data, c: EmailContext) => Rendered> = {
  enquiry_received(d, c) {
    const url = `${c.appUrl}/my-request/${encodeURIComponent(s(d.token))}`;
    const hello = firstName(d.name) ? `Hi ${firstName(d.name)},` : 'Hi,';
    const title = 'We have your enquiry';
    return {
      subject: subjectLine(`We have your enquiry ${s(d.number)}`),
      html: layout({ title, preview: `Reference ${s(d.number)}. We will reply by email.`, ctx: c, body:
        para(esc(hello)) + para(`Thanks for telling us about <strong>${esc(d.project_name)}</strong>. Your reference is <strong>${esc(d.number)}</strong>.`)
        + (s(d.plan) ? para(`We have your plan too: <strong>${esc(d.plan)}</strong>.`) : '')
        + para('A member of our team reads every enquiry and replies by email. You can see what you sent and where it stands at any time:')
        + button('View my request', url) + para('If anything changes, reply to this email and we will update your request.') }),
      text: [hello, '', `Thanks for telling us about ${s(d.project_name)}. Your reference is ${s(d.number)}.`, ...(s(d.plan) ? [`We have your plan too: ${s(d.plan)}.`] : []), '', 'A member of our team reads every enquiry and replies by email.', `View my request: ${url}`, textFooter(c)].join('\n')
    };
  },
  chat_reply(d, c) {
    const hello = firstName(d.name) ? `Hi ${firstName(d.name)},` : 'Hi,';
    const title = 'We replied to your chat';
    const lead = 'You left the chat before we could answer. Here is our reply:';
    const tail = 'Reply to this email, or open the site in the same browser to keep talking in the chat.';
    return {
      subject: subjectLine('A reply to your chat with TokenRocket'),
      html: layout({ title, preview: 'We answered the message you left in the chat.', ctx: c, body: para(esc(hello)) + para(lead) + para(esc(s(d.message))) + button('Open the chat', c.appUrl) + para(tail) }),
      text: [hello, '', lead, '', s(d.message), '', tail, c.appUrl, textFooter(c)].join('\n')
    };
  },
  enquiry_reply(d, c) {
    const hello = firstName(d.name) ? `Hi ${firstName(d.name)},` : 'Hi,';
    // somebody who wrote an email has no enquiry number
    const about = !s(d.number) ? 'your message' : s(d.project_name) ? `your enquiry ${s(d.number)} about ${s(d.project_name)}` : `your enquiry ${s(d.number)}`;
    const title = s(d.number) ? 'About your enquiry' : 'About your message';
    const tail = 'Reply to this email and our team gets your answer.';
    return {
      subject: subjectLine(s(d.number) ? `About your enquiry ${s(d.number)}` : title),
      html: layout({ title, preview: `A message from our team about ${about}.`, ctx: c, body: para(esc(hello)) + para(esc(`We are writing about ${about}.`)) + para(esc(s(d.message))) + para(tail) }),
      text: [hello, '', `We are writing about ${about}.`, '', s(d.message), '', tail, textFooter(c)].join('\n')
    };
  },
  enquiry_continue(d, c) {
    const url = `${c.appUrl}/contact?continue=${encodeURIComponent(s(d.token))}`;
    const hello = firstName(d.name) ? `Hi ${firstName(d.name)},` : 'Hi,';
    const title = 'Your saved enquiry';
    const what = s(d.project_name) ? `your enquiry about <strong>${esc(d.project_name)}</strong>` : 'your enquiry';
    const days = s(d.days) || '14';
    return {
      subject: subjectLine('Pick up your TokenRocket enquiry where you left off'),
      html: layout({ title, preview: `Your answers are saved for ${days} days.`, ctx: c, body:
        para(esc(hello)) + para(`You asked us to save ${what}. Your answers are waiting: open the form, finish it and send it when you are ready.`)
        + button('Continue my enquiry', url) + para(`The link works for ${esc(days)} days. Nothing has been sent to our team yet.`) }),
      text: [hello, '', `You asked us to save your enquiry${s(d.project_name) ? ` about ${s(d.project_name)}` : ''}. Your answers are waiting.`, `Continue my enquiry: ${url}`, `The link works for ${days} days. Nothing has been sent to our team yet.`, textFooter(c)].join('\n')
    };
  },
  // 0166: the email an Admin writes. An empty line starts a paragraph, a line with * is a list line. data: subject, body, name, button_label, button_path
  campaign(d, c) {
    const title = s(d.subject), hello = firstName(d.name) ? `Hi ${firstName(d.name)},` : 'Hi,', label = s(d.button_label), url = s(d.button_path) ? c.appUrl + s(d.button_path) : '';
    const parts = s(d.body).split(/\n\s*\n/).map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean)).filter((p) => p.length);
    const one = (lines: string[]): string => { const at = lines.findIndex((l) => l.startsWith('*')), head = at < 0 ? lines : lines.slice(0, at), points = at < 0 ? [] : lines.slice(at);
      return (head.length ? para(head.map(esc).join('<br>')) : '') + (points.length ? bullets(points.map((l) => l.replace(/^\*\s*/, ''))) : ''); };
    return {
      subject: subjectLine(title),
      html: layout({ title, preview: short(parts.flat().join(' '), 120), ctx: c, body: para(esc(hello)) + parts.map(one).join('') + (label && url ? button(label, url) : '') + para('Your TokenRocket team') }),
      text: [hello, '', parts.map((p) => p.join('\n')).join('\n\n'), '', ...(label && url ? [`${label}: ${url}`, ''] : []), 'Your TokenRocket team', textFooter(c)].join('\n')
    };
  },
  /** The same email to the Admin who wrote it, with the line that people can unsubscribe with. */
  campaign_test(d, c) {
    const r = R1_TEMPLATES.campaign!(d, { ...c, unsubscribeUrl: `${c.appUrl}/unsubscribe` });
    return { ...r, subject: subjectLine(`Test: ${s(d.subject)}`) };
  },
  // REQ-045: a holiday. Words only, and no button on a day of remembrance. data: greetingWords of the kit, solemn
  holiday_greeting(d, c) {
    const title = s(d.subject);
    return {
      subject: subjectLine(title),
      html: layout({ title, preview: s(d.message), ctx: c, body: para(esc(d.hello)) + para(esc(d.message)) + (d.solemn === true || d.partner === true ? '' : button('Visit TokenRocket', c.appUrl)) + para('Your TokenRocket team') }),
      text: [s(d.hello), '', s(d.message), '', ...(d.solemn === true || d.partner === true ? [] : [`Visit TokenRocket: ${c.appUrl}`, '']), 'Your TokenRocket team', textFooter(c)].join('\n')
    };
  },
  staff_enquiry_new(d, c) {
    const url = `${c.appUrl}/staff/leads/${encodeURIComponent(s(d.lead_id))}`;
    const title = `New enquiry ${s(d.number)}`;
    const facts: Array<[string, unknown]> = [['Project', d.project_name], ['Stage', inWords(d.stage)], ['Budget', inWords(d.budget_band)], ['Chain', d.chain], ['Services', Array.isArray(d.services) ? d.services.map(inWords).join(', ') : ''], ['Plan attached', d.plan], ['Intent', inWords(d.intent_level)]];
    return {
      subject: subjectLine(`New enquiry ${s(d.number)}: ${short(d.project_name)}`),
      html: layout({ title, preview: 'Claim it in the staff portal.', ctx: c, body: para('A new project enquiry is waiting in the open pool.') + rows(facts) + button('Open the lead', url) + para('Contact details are in the portal, not in this email.') }),
      text: [title, '', ...facts.filter(([, v]) => v).map(([k, v]) => `${k}: ${s(v)}`), '', `Open the lead: ${url}`, textFooter(c)].join('\n')
    };
  },
  staff_enquiry_waiting(d, c) {
    const url = `${c.appUrl}/staff/leads/${encodeURIComponent(s(d.lead_id))}`;
    const title = 'A lead is waiting for an owner';
    const line = `${s(d.number) ? `Enquiry ${s(d.number)}` : 'A new lead'} has had nobody on it for ${s(d.minutes) || 'several'} minutes.`;
    return { subject: subjectLine(`Waiting lead ${s(d.number)}`), html: layout({ title, preview: line, ctx: c, body: para(esc(line)) + button('Claim the lead', url) }), text: [title, '', line, `Claim the lead: ${url}`, textFooter(c)].join('\n') };
  },
  staff_site_alert(d, c) {
    const url = `${c.appUrl}${s(d.url).startsWith('/') ? s(d.url) : '/staff'}`;
    const title = `Site alert: ${s(d.title)}`;
    return { subject: subjectLine(title), html: layout({ title, preview: s(d.detail), ctx: c, body: para(esc(d.detail)) + button('Open the portal', url) }), text: [title, '', s(d.detail), url, textFooter(c)].join('\n') };
  },
  push_stopped(_d, c) {
    const title = 'App alerts have stopped on your phone';
    return { subject: subjectLine(title), html: layout({ title, preview: 'Open the TokenRocket app and sign in to turn alerts back on.', ctx: c, body: para('The TokenRocket app could no longer reach your phone, so alerts have stopped. Your account and emails are not affected.') + para('Open the app and sign in again to turn alerts back on.') }), text: [title, '', 'The TokenRocket app could no longer reach your phone, so alerts have stopped.', 'Open the app and sign in again to turn alerts back on.', textFooter(c)].join('\n') };
  },
  notify_digest(d, c) { return digest(d, c, 'Your TokenRocket updates', 'Here is what happened on your account since the last digest.', 'Open your client account to see each item. You can change how often you hear from us under Notifications.', ['Open my account', `${c.appUrl}/account`]); },
  staff_notify_digest(d, c) { return digest(d, c, 'Your TokenRocket staff digest', 'Here is what was held for your digest.', 'Open the staff portal to act on each item. You can change this under My notifications.', ['Open the portal', `${c.appUrl}/staff`]); },
  // the Admin's daily email (0043, kit sql/admin-email-quiet.sql.tmpl): the staff emails held back since the last one,
  // one line per kind with how many more like it. data: name, items [{line, more}], count, url
  admin_digest(d, c) {
    const items = Array.isArray(d.items) ? (d.items as Array<{ line?: unknown; more?: unknown }>) : [];
    const n = Number(d.count ?? items.length) || 0;
    const lines = items.map((i) => `${s(i.line)}${Number(i.more) > 0 ? ` (and ${Number(i.more)} more like it)` : ''}`);
    const url = `${c.appUrl}${s(d.url).startsWith('/') ? s(d.url) : '/admin'}`;
    const title = 'Your daily summary';
    const lead = `${n} ${n === 1 ? 'update' : 'updates'} since the last summary. Nothing here needed you at once.`;
    const tail = 'Choose which emails come at once under Settings, Emails to you.';
    return { subject: subjectLine(`Your TokenRocket daily summary: ${n} ${n === 1 ? 'update' : 'updates'}`),
      html: layout({ title, preview: lead, ctx: c, body: para(esc(lead)) + bullets(lines) + button('Open the Admin portal', url) + para(esc(tail)) }),
      text: [title, '', lead, '', ...lines.map((l) => `- ${l}`), '', `Open the Admin portal: ${url}`, tail, textFooter(c)].join('\n') };
  },
  staff_ledger_statement(d, c) {
    const title = `Books for ${s(d.month)}`;
    const cur = s(d.currency).toUpperCase();
    const lines = [`Revenue: ${s(d.revenue)} ${cur}`, `Expenses: ${s(d.expenses)} ${cur}`, `Net: ${s(d.net)} ${cur}`];
    return { subject: subjectLine(title), html: layout({ title, preview: `Revenue ${s(d.revenue)}, net ${s(d.net)} ${cur}.`, ctx: c, body: para(esc(`The books for ${s(d.month)} are ready.`)) + rows([['Revenue', `${s(d.revenue)} ${cur}`], ['Expenses', `${s(d.expenses)} ${cur}`], ['Net', `${s(d.net)} ${cur}`]]) + button('Open Accounting', `${c.appUrl}/staff/accounting`) + para('Open Accounting in the staff portal for the trial balance, the GST/HST return and the exports, then close the month.') }), text: [title, '', ...lines, '', `Open Accounting: ${c.appUrl}/staff/accounting`, 'Close the month there.', textFooter(c)].join('\n') };
  },
  staff_site_recovered(d, c) {
    const title = `Recovered: ${s(d.title)}`;
    return { subject: subjectLine(title), html: layout({ title, preview: 'The alert has cleared.', ctx: c, body: para('This alert has cleared. Nothing more to do.') + button('See site health', `${c.appUrl}/admin/health`) }), text: [title, '', 'This alert has cleared. Nothing more to do.', `See site health: ${c.appUrl}/admin/health`, textFooter(c)].join('\n') };
  }
};

// Every template names its category: the category picks the provider (kit 0.1.2). Transactional and staff mail leave
// through Amazon SES; marketing leaves through Amazon SES too. A code without a category here fails the build.
function digest(d: Data, c: EmailContext, title: string, lead: string, tail: string, cta: [string, string]): Rendered {
  const items = Array.isArray(d.items) ? (d.items as Array<{ label?: unknown; at?: unknown }>) : [];
  const lines = items.map((i) => `${s(i.label)} (${s(i.at)})`);
  return { subject: subjectLine(title), html: layout({ title, preview: `${items.length} update${items.length === 1 ? '' : 's'} for you.`, ctx: c, body: para(esc(lead)) + bullets(lines) + button(cta[0], cta[1]) + para(esc(tail)) }), text: [title, '', lead, ...lines.map((l) => `- ${l}`), '', `${cta[0]}: ${cta[1]}`, '', tail, textFooter(c)].join('\n') };
}
export const CATALOGUE = defineTemplates({
  enquiry_received: { category: 'transactional', subject: 'We have your enquiry' },
  chat_reply: { category: 'transactional', subject: 'A reply to your chat with TokenRocket' },
  enquiry_reply: { category: 'transactional', subject: 'About your enquiry' },
  enquiry_continue: { category: 'transactional', subject: 'Pick up your enquiry where you left off' },
  holiday_greeting: { category: 'marketing', subject: 'A holiday greeting' },
  campaign: { category: 'marketing', subject: 'News from TokenRocket' },
  campaign_test: { category: 'staff', subject: 'Test of a marketing email' },
  staff_enquiry_new: { category: 'staff', subject: 'New enquiry' },
  staff_enquiry_waiting: { category: 'staff', subject: 'Waiting lead' },
  staff_site_alert: { category: 'staff', subject: 'Site alert' },
  staff_site_recovered: { category: 'staff', subject: 'Recovered' },
  staff_ledger_statement: { category: 'staff', subject: 'Monthly books' },
  notify_digest: { category: 'transactional', subject: 'Your updates' },
  push_stopped: { category: 'transactional', subject: 'App alerts stopped' },
  staff_notify_digest: { category: 'staff', subject: 'Your staff digest' },
  admin_digest: { category: 'staff', subject: 'Your daily summary' },
  ...Object.fromEntries(Object.entries(R2_CATEGORIES).map(([k, category]) => [k, { category, subject: k }]))
});
const TEMPLATES: Record<string, (d: Data, c: EmailContext) => Rendered> = { ...R1_TEMPLATES, ...R2_TEMPLATES };
export const EMAIL_CODES = Object.keys(TEMPLATES);
/** Emails to one person that are due in the same minute go as one (kit email/combine). */
export function renderEmail(code: string, data: Data, ctx: EmailContext): Rendered | null {
  const t = TEMPLATES[code];
  if (!t) return null;
  const r = t(data, ctx);
  return { ...r, html: markTogether(r.html, code, (CATALOGUE as Record<string, { category: string }>)[code]!.category) };
}
