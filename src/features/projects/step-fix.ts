import { longDate } from '../../lib/money.ts';

// A step put right (0165): what the website page and the app's view both say. The database gives the options of this person and checks them again.
export interface StepOption { key: string; label: string; note?: string; day?: string; min?: string; max?: string; tells?: string }
export interface StepFix { id: string; number: string; project_name: string; status: string; client: { name: string; email_ok: boolean }; milestone: { id: string; title: string; status: string } | null; sent: Array<{ code: string; at: string; emailed: boolean }>; options: StepOption[] }
export interface FixLine { at: string; by: string | null; step: string; what: string; day_was: string | null; day: string | null; reason: string; told: boolean }

export const NOT_HERE = 'Nothing on this step can be changed by you here. A paid deposit, a signature and a cancelled project stay as they are: money goes back with a refund, beside the payment.';
export const stepTitle = (s: StepFix): string => s.milestone ? s.milestone.title : `Project ${s.number}, now ${s.status.replace('_', ' ')}`;
/** What the client already has about this step, before anybody confirms a change to it. */
export const sentIntro = (s: StepFix): string => s.sent.length ? `${s.client.name} was already sent this about it. ${s.sent.some((n) => n.emailed) ? 'It stays in their account and in their mailbox.' : 'It stays in their account; none of it was emailed.'}` : `${s.client.name} was not sent anything about this step.`;
export const TELL_ABOUT = (o: StepOption | undefined): string => o?.tells ? 'The client gets the usual email and update of this step.' : 'The client gets one email and an update with your words.';
export const QUIET = 'Off: nobody is emailed.';
export const fixWhy = (f: FixLine): string => `${f.reason.replace(/[.\s]+$/, '')}. ${f.told ? 'The client was told.' : 'The client was not emailed.'}`;
export const fixLine = (f: FixLine): string => `${f.step}: ${f.what}${f.day ? ` (${f.day_was ? longDate(f.day_was) : 'no day'} to ${longDate(f.day)})` : ''}`;
