// What the live chat says first on a public page, up to four lines in a visit (platform REQ-145). Each line stands on its own and promises no
// price, no date and no result of a token. Pages with nothing to ask about stay silent.
const QUIET = /^\/(approve|careers|privacy|terms|cancellation-policy|cookies|my-request|p|pay|proposal|review|sign|unsubscribe)(\/|$)/;
const ALL = ['Tell us where your project stands today, and we say what comes next.', 'Ask how we work or what a service includes. Common questions get an answer right away.', 'Leave your email in the chat and the answer reaches you there too.'];
const LINES: [RegExp, string[]][] = [
  [/^\/services(\/|$)/, ['Ask what this service includes and what you need to have ready.', 'Tell us which chain you build on, and we say how this service fits.']],
  [/^\/(cost|tools)(\/|$)/, ['Ask what changes the price of a project.']],
  [/^\/(compare|crypto|crypto-list|guide|playbooks)(\/|$)/, ['If your question is not on this page, write it here.']],
  [/^\/(case-studies|reviews|about|how-we-work)(\/|$)/, ['Ask how a project runs from the first message to the handover.']],
  [/^\/faq(\/|$)/, ['If your question is not on this page, write it here.']],
  [/^\/contact(\/|$)/, ['You can write to us here instead of the form.']],
];
export const chatLines = (path: string): readonly string[] | null => (QUIET.test(path) ? null : [...(LINES.find(([re]) => re.test(path))?.[1] ?? []), ...ALL].slice(0, 4));
