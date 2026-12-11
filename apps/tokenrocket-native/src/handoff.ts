import { Linking } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { query } from '@almash/kit/native-app/api-core';
import type { ActResult, Handoff } from './view';
import { views } from './session';
import { HANDOFF_PROBLEM, keptFor, readHandoff } from './handoff-logic';

// A hand-off through the phone's own browser (Linking, never a WebView), for Google's Search Console consent screen. The
// same safe pattern as the staff sign-in: what the server asked the app to keep (the secret verifier and the flow) stays in
// the Keychain or Keystore, never in a URL; the universal link https://tokenrocket.ca/app/seo-callback brings back Google's
// code and the state, and the app then sends the finish act with the code and what it kept.
const KEY = 'tokenrocket.handoff';
const opts: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
export type HandoffDone = { ok: boolean; text: string; path?: string };

export async function startHandoff(h: Handoff): Promise<{ ok: boolean; message?: string }> {
  if (!/^https:\/\//.test(h.url)) return { ok: false, message: HANDOFF_PROBLEM.setup };
  await SecureStore.setItemAsync(KEY, JSON.stringify({ state: h.state, keep: h.keep, path: h.path, finish: h.finish, at: Date.now() }), opts);
  return Linking.openURL(h.url).then(() => ({ ok: true }), () => ({ ok: false, message: 'The browser did not open. Try again.' }));
}

async function finish(url: string): Promise<HandoffDone> {
  const back = readHandoff(url)!;
  if ('problem' in back) { await SecureStore.deleteItemAsync(KEY, opts); return { ok: false, text: HANDOFF_PROBLEM[back.problem]! }; }
  const k = keptFor(await SecureStore.getItemAsync(KEY, opts), back);
  await SecureStore.deleteItemAsync(KEY, opts);
  if (!k.ok) return { ok: false, text: HANDOFF_PROBLEM[k.problem]! };
  const r = await views.post<ActResult>(`/v${k.kept.path}${query({ act: k.kept.finish })}`, { ...k.kept.keep, code: back.code });
  return r.ok ? { ok: true, text: r.data.message ?? 'Saved.', path: k.kept.path } : { ok: false, text: r.error, path: k.kept.path };
}

// one answer per link: a cold start replays it, and the screen it opens may ask again
let last: { url: string; done: Promise<HandoffDone> } | null = null;
/** Finish the hand-off a link brings back (once per link), or null when the link is something else. */
export function handleHandoff(url: string | null | undefined): Promise<HandoffDone> | null {
  if (!url || !readHandoff(url)) return null;
  if (last?.url !== url) last = { url, done: finish(url) };
  return last.done;
}
/** The hand-off that came back while the app was open, if any. */
export const lastHandoff = (): Promise<HandoffDone> | null => last?.done ?? null;
// listen for the app's whole life: the link can come back while any screen is open
Linking.addEventListener('url', (e) => { handleHandoff(e.url); });
