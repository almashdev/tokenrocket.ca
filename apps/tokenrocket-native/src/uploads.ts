import { useEffect, useRef } from 'react';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { appSender, createAppUploads } from '@almash/kit/native-app/uploads';
import { readAnswer, Refused, WORDS, type Result, type Sender } from '@almash/kit/uploads';
import { getToken, views } from './session';

// Pictures sent behind the person (REQ-112): the pictures of a bug report, up to 6, and the photo of a person's own page. Only staff
// send any, so the phone keeps which staff member they belong to (an id). They leave with that person's sign-out, and before a
// file goes out the server says whose token it goes with: another person signing in clears them first.
const extra = (Constants.expoConfig?.extra ?? {}) as { apiBase?: string; build?: number };
const API = extra.apiBase ?? 'https://tokenrocket.ca/api/m/v1';
const OWNER = 'tokenrocket.files-of';
const opts: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
/** One queue for this phone. */
export const PHONE = 'this-phone';
export const PAGE_PHOTO = 'page-photo';
export const MOST_PICTURES = 6;
const AGAIN = 'Sign in again, then press Retry.';
let sure: string | undefined;
let since: number | undefined;

/** Signed out: what was still on its way goes, on the phone too. */
export async function dropFiles(before = Infinity): Promise<void> {
  sure = undefined;
  if (uploads.user === null) await uploads.setUser(PHONE);   // what an earlier visit left is read first
  for (const f of uploads.finishes.filter((x) => x.born < before)) uploads.clear(f.group);
  for (const j of uploads.jobs.filter((x) => x.born < before)) uploads.remove(j.id);
  await SecureStore.deleteItemAsync(OWNER, opts).catch(() => {});
}
const tokenOf = async (): Promise<string> => {
  const token = await getToken();
  if (!token) throw new Refused(AGAIN);
  if (sure !== token) {
    const s = await views.get<{ staff?: string }>('/session');
    if (!s.ok) throw s.code === 'auth' ? new Refused(AGAIN) : new Error(s.code);
    const id = s.data.staff, was = await SecureStore.getItemAsync(OWNER, opts);
    if (!id) throw new Refused(AGAIN);
    // pictures chosen before this sign-in, by somebody else or by nobody we know
    if (was !== id && (was || since)) await dropFiles(since);
    await SecureStore.setItemAsync(OWNER, id, opts);
    sure = token;
  }
  return token;
};
/** A new staff sign-in: another person's pictures go, the same person's carry on. */
export async function signedIn(): Promise<void> {
  const token = await getToken();
  if (!token || token === sure) return;
  since = Date.now();
  try { await tokenOf(); } catch { return; }   // asked again before the next one goes
  for (const j of uploads.jobs) if (j.error === AGAIN) uploads.retry(j.id);
  for (const f of uploads.finishes) if (f.error === AGAIN) uploads.retry(f.id);
  uploads.wake();
}

const headers = () => ({ 'x-tr-build': String(extra.build ?? 1) });
const send = (path: string): Sender => appSender({ url: `${API}/v${path}`, getToken: tokenOf, headers });
const named = (pictures: Result[]) => pictures.map((p) => String(p.picture));
export const uploads = createAppUploads({
  senders: { picture: send('/staff/bug-reports?act=picture'), pagePhoto: send('/staff/my-page?act=photo') },
  finishers: {
    report: async (args, pictures, { key }) => {
      const r = await fetch(`${API}/v/staff/bug-reports?act=report`, { method: 'POST', body: JSON.stringify({ ...(args as object), pictures: named(pictures) }),
        headers: { ...headers(), accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${await tokenOf()}`, 'idempotency-key': key } });
      readAnswer(r.status, await r.text(), WORDS);
    }
  }
});

let fresh = `bug:${Date.now()}`;
/** The pictures chosen for the report being written: not those of a report that is on its way. */
export const reportGroup = (): string => uploads.jobs.find((j) => j.sender === 'picture' && !uploads.finishes.some((f) => f.group === j.group))?.group ?? fresh;
type Said = Awaited<ReturnType<typeof views.post<{ message?: string }>>>;
/** Sends the report, or lets it wait for its pictures while the person carries on. */
export async function sendReport(path: string, body: unknown): Promise<Said> {
  const group = reportGroup();
  if (uploads.unsent(group)) {
    if (!uploads.finishWhenSent({ group, kind: 'report', args: body, label: 'Your report', href: '/staff/bug-reports' })) return { ok: false, code: 'auth', error: uploads.words.signIn };
    fresh = `bug:${Date.now()}`;
    return { ok: true, data: { message: 'Your report goes as soon as its pictures arrive. You can carry on.' } };
  }
  const r = await views.post<{ message?: string }>(path, { ...(body as object), pictures: named(uploads.results(group)) });
  if (r.ok) { uploads.clear(group); fresh = `bug:${Date.now()}`; }
  return r;
}
/** Runs when something of the queue has arrived: read the page again. */
export function useSaved(load: () => void): void {
  const fn = useRef(load);
  useEffect(() => { fn.current = load; });
  useEffect(() => uploads.onSaved(() => fn.current()), []);
}
