import { createHandoff, type HandoffDone } from '@almash/kit/native-app/handoff';
import { views } from './session';
import { HANDOFF_WORDS, SEO_CALLBACK } from './handoff-logic';

// A hand-off through the phone's own browser for Google's Search Console consent screen: the kit's createHandoff, with
// TokenRocket's link (https://tokenrocket.ca/app/seo-callback) and words.
export type { HandoffDone };
export const { startHandoff, handleHandoff, lastHandoff } = createHandoff({ views, storeKey: 'tokenrocket.handoff', callback: SEO_CALLBACK, problems: HANDOFF_WORDS });
