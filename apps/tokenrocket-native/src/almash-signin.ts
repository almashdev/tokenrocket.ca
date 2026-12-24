// The Almash login for clients in the app: what came back in /app/account-callback?code=... or ?error=... (the site's
// universal link, or tokenrocket://account-callback from its fallback page). Pure, so node tests run it (account.test.ts).
export const ALMASH_FAILED = 'That sign-in did not finish. Start again.';
const WORDS: Record<string, string> = {
  switched_off: 'The Almash login is switched off right now. Use the email link.',
  cancelled: 'You did not share your email address, so nothing changed.',
  unavailable: 'The Almash login does not answer right now. Use the email link, or try again in a few minutes.'
};
export function almashAnswer(path: string): { code: string } | { error: string } | null {
  const m = /^(?:\/app)?\/account-callback\?([^#]*)/.exec(path);
  if (!m) return null;
  const q = new URLSearchParams(m[1]), code = q.get('code') ?? '', error = q.get('error') ?? '';
  return /^[A-Za-z0-9_-]{43}$/.test(code) ? { code } : { error: Object.hasOwn(WORDS, error) ? WORDS[error]! : ALMASH_FAILED };
}
