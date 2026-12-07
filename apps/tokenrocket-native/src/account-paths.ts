// Pure helpers for the account area (REQ-094): the tokens in emailed links and the one signal that the signed-in person
// changed. No React Native import, so node tests run it (account.test.ts).

/** The `t` of a path such as /account/verify?t=... or /account/delete?t=..., or null. */
export function queryToken(path: string): string | null {
  const i = path.indexOf('?');
  const t = i < 0 ? null : new URLSearchParams(path.slice(i + 1)).get('t');
  return t && /^[A-Za-z0-9_-]{20,80}$/.test(t) ? t : null;
}
/** The investor sign-in link's token (/investor/in/<43 characters>), or null. */
export function investorLinkToken(path: string): string | null {
  return /^\/investor\/in\/([A-Za-z0-9_-]{43})(?:[?#]|$)/.exec(path)?.[1] ?? null;
}

// Sign-in, sign-out and account deletion change who is signed in; the app frame listens and asks /session again.
const listeners = new Set<() => void>();
/** Listen for a change of the signed-in person; returns the function that stops listening. */
export function onSessionChange(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function sessionChanged(): void { for (const fn of [...listeners]) fn(); }
