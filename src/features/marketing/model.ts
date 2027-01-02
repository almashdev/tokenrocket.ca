// Marketing email (0164): what the website page and the app view share. No React and no server code.
export type Kind = 'newsletter' | 'event' | 'offer';
export const KINDS: Array<[Kind, string]> = [['newsletter', 'Newsletter'], ['event', 'Event'], ['offer', 'Offer']];
export const kindName = (k: string): string => KINDS.find(([v]) => v === k)?.[1] ?? k;
export type State = 'draft' | 'scheduled' | 'sending' | 'sent' | 'stopped';
export const STATE: Record<State, string> = { draft: 'Draft', scheduled: 'Scheduled', sending: 'Going out', sent: 'Sent', stopped: 'Stopped' };
export interface Campaign {
  id: string; kind: Kind; subject: string; body: string; button_label: string | null; button_path: string | null; status: State; send_at: string | null; created_at: string; updated_at: string;
  started_at: string | null; finished_at: string | null; stop_reason: string | null; by: string | null; people: number; waiting: number; sent: number; failed: number; skipped: number; unsubscribed: number;
}
export interface Calendar {
  month: string; greetings: Array<{ on: string; name: string; subject: string; state: 'sent' | 'planned' | 'off' }>;
  emails: Array<{ id: string; on: string; at: string; subject: string; kind: Kind; status: State }>;
}
export interface Campaigns { blocked: 'address' | 'email' | null; people: number; a_day: number; today: string; rows: Campaign[]; calendar: Calendar }

/** The hours a marketing email may start, in Toronto: the database holds the rule (app.campaign_schedule). */
export const HOURS: Array<[string, string]> = Array.from({ length: 10 }, (_, i) => i + 9).map((h) => [String(h), h < 12 ? `${h} a.m.` : h === 12 ? 'Noon' : `${h - 12} p.m.`]);
export const peopleWord = (n: number): string => `${n.toLocaleString('en-CA')} ${n === 1 ? 'person' : 'people'}`;
/** Who would get it, and what the daily limit means for this many people. */
export const reach = (d: Pick<Campaigns, 'people' | 'a_day'>): string => !d.people ? 'Nobody has agreed to marketing email yet, so nobody would get one.'
  : `${peopleWord(d.people)} agreed to marketing email and would get it today. ${d.a_day && d.people > d.a_day ? `At most ${d.a_day} leave a day, so it takes ${Math.ceil(d.people / d.a_day)} days.` : `At most ${d.a_day} leave a day, so receipts still go out.`}`;
