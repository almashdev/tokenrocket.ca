import { buildIcs, icsFold } from '@almash/kit/calendar';
import type { Senders } from '@almash/kit/email';

// The calendar file of a staff invitation (0164): a whole day, so no time zone. Built by the kit, which knows meetings with a time.
export interface Invite { method: 'REQUEST' | 'CANCEL'; uid: string; sequence: number; kind: 'milestone' | 'start'; on: string; title: string | null; project_name: string; project_id: string }
/** What the calendar shows. Only the project's name: a client's name is never in it. */
export const inviteTitle = (v: Pick<Invite, 'kind' | 'project_name'>): string => `${v.project_name}: ${v.kind === 'start' ? 'project starts' : 'milestone due'}`;
const day = (iso: string, plus = 0): string => new Date(Date.parse(`${iso}T12:00:00Z`) + plus * 86_400_000).toISOString().slice(0, 10).replace(/-/g, '');

export function inviteIcs(v: Invite, o: { to: string; from: string; appUrl: string; stamp?: Date }): string {
  const noon = new Date(`${v.on}T17:00:00Z`), url = `${o.appUrl}/staff/projects/${v.project_id}`;
  const text = buildIcs({ method: v.method, uid: v.uid, sequence: v.sequence, start: noon, end: new Date(noon.getTime() + 3_600_000), summary: inviteTitle(v), description: [v.title, url].filter(Boolean).join('\n'), location: url,
    organizer: { name: 'TokenRocket', email: /<([^>]+)>/.exec(o.from)?.[1] ?? o.from }, attendee: { email: o.to }, stamp: o.stamp, prodId: '-//TokenRocket//Projects//EN' });
  return text.replace(/\r\n /g, '').replace(/BEGIN:VTIMEZONE[\s\S]*END:VTIMEZONE\r\n/, '').split('\r\n').map((l) => icsFold(
    l.startsWith('DTSTART;') ? `DTSTART;VALUE=DATE:${day(v.on)}` : l.startsWith('DTEND;') ? `DTEND;VALUE=DATE:${day(v.on, 1)}` : l === 'TRANSP:OPAQUE' ? 'TRANSP:TRANSPARENT' : l.startsWith('TRIGGER:') ? 'TRIGGER:PT9H'
      // nobody reads the answers, so the calendar does not ask for one
      : l.startsWith('ATTENDEE;') ? l.replace('RSVP=TRUE', 'RSVP=FALSE') : l)).join('\r\n');
}
export const inviteFile = (v: Invite, o: Parameters<typeof inviteIcs>[1]): { filename: string; content: string; content_type: string } =>
  ({ filename: 'invite.ics', content: Buffer.from(inviteIcs(v, o)).toString('base64'), content_type: `text/calendar; method=${v.method}; charset=UTF-8` });
/** The same way out, with the calendar file on the email. */
export const withInvite = (by: Senders, file: ReturnType<typeof inviteFile>): Senders => ({ ses: by.ses && { send: (m) => by.ses!.send({ ...m, attachments: [file] }) } });
