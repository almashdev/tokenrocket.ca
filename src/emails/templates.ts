import { button, esc, layout, para, rows, subjectLine, textFooter, type EmailContext, type Rendered } from './theme.ts';

// Every email TokenRocket sends, by catalogue code (emails/catalogue.json). Data comes from the database job; anything
// a visitor typed is escaped in the HTML and stripped of line breaks in the subject.
type Data = Record<string, unknown>;
const s = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const firstName = (v: unknown): string => s(v).split(/\s+/)[0] ?? '';

const TEMPLATES: Record<string, (d: Data, c: EmailContext) => Rendered> = {
  enquiry_received(d, c) {
    const url = `${c.appUrl}/my-request/${encodeURIComponent(s(d.token))}`;
    const hello = firstName(d.name) ? `Hi ${firstName(d.name)},` : 'Hi,';
    const title = 'We have your enquiry';
    return {
      subject: subjectLine(`We have your enquiry ${s(d.number)}`),
      html: layout({ title, preview: `Reference ${s(d.number)}. We will reply by email.`, ctx: c, body:
        para(esc(hello)) + para(`Thanks for telling us about <strong>${esc(d.project_name)}</strong>. Your reference is <strong>${esc(d.number)}</strong>.`)
        + para('A member of our team reads every enquiry and replies by email. You can see what you sent and where it stands at any time:')
        + button('View my request', url) + para('If anything changes, reply to this email and we will update your request.') }),
      text: [hello, '', `Thanks for telling us about ${s(d.project_name)}. Your reference is ${s(d.number)}.`, '', 'A member of our team reads every enquiry and replies by email.', `View my request: ${url}`, textFooter(c)].join('\n')
    };
  },
  staff_enquiry_new(d, c) {
    const url = `${c.appUrl}/staff/leads/${encodeURIComponent(s(d.lead_id))}`;
    const title = `New enquiry ${s(d.number)}`;
    const facts: Array<[string, unknown]> = [['Project', d.project_name], ['Stage', d.stage], ['Budget', d.budget_band], ['Chain', d.chain], ['Services', Array.isArray(d.services) ? d.services.join(', ') : ''], ['Intent', d.intent_level]];
    return {
      subject: subjectLine(`New enquiry ${s(d.number)}: ${s(d.project_name)}`),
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
  staff_site_recovered(d, c) {
    const title = `Recovered: ${s(d.title)}`;
    return { subject: subjectLine(title), html: layout({ title, preview: 'The alert has cleared.', ctx: c, body: para('This alert has cleared. Nothing more to do.') }), text: [title, '', 'This alert has cleared.', textFooter(c)].join('\n') };
  },
  staff_job_failed(d, c) {
    const title = `A scheduled job failed: ${s(d.job)}`;
    return { subject: subjectLine(title), html: layout({ title, preview: 'It will run again on the next tick.', ctx: c, body: para(`The job <strong>${esc(d.job)}</strong> failed with ${esc(d.error) || 'an error'}. It runs again on the next tick.`) + button('Open site health', `${c.appUrl}/admin/health`) }), text: [title, '', `Error: ${s(d.error)}`, textFooter(c)].join('\n') };
  }
};

export const EMAIL_CODES = Object.keys(TEMPLATES);
export function renderEmail(code: string, data: Data, ctx: EmailContext): Rendered | null {
  const t = TEMPLATES[code];
  return t ? t(data, ctx) : null;
}
