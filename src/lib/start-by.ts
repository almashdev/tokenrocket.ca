import { longDate } from './money.ts';

// The last day the work of a proposal can start (app.proposal_start_by), in the words of the client's page, the app and the staff page.
export interface StartBy { start_by?: string | null; launch_on?: string | null; weeks: number | null }
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });

/** For the client. Null when no day is known or the proposal is signed. */
export function signByLine(v: StartBy, day = today()): string | null {
  if (!v.start_by) return null;
  if (v.start_by <= day) return v.launch_on ? `Sign today: the plan needs its time before your launch on ${longDate(v.launch_on)}. Need other dates? Reply to the proposal email.` : 'Your signature is the next step. Work starts after it and the deposit.';
  return v.launch_on ? `Sign by ${longDate(v.start_by)} to keep ${v.weeks ? `the full ${v.weeks} week${v.weeks === 1 ? '' : 's'}` : 'the planned time'} before your launch on ${longDate(v.launch_on)}.` : `Sign by ${longDate(v.start_by)} so we can plan the start.`;
}
/** For staff, on the proposal of an enquiry. */
export function staffStartLine(v: StartBy, day = today()): string | null {
  if (!v.start_by) return null;
  return `${v.start_by <= day ? 'Late: the work should have started by' : 'Not signed. The work must start by'} ${longDate(v.start_by)}${v.launch_on ? ` for the launch on ${longDate(v.launch_on)}` : ''}.`;
}
