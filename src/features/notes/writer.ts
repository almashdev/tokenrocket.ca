import { aiAvailable } from '@almash/kit/ai';
import { NOTES } from './config.ts';

/** One line for the Admin: where new notes come from on this server. */
export const writerState = (env: Record<string, string | undefined>): string => aiAvailable(env)
  ? `A model writes one note every ${NOTES.cadenceDays ?? 3} days while a topic is unused (${NOTES.topics.length} topics). A note that fails its checks is not published and raises an alert.`
  : 'Only notes written by hand appear: the writing assistant is not switched on for this site.';
