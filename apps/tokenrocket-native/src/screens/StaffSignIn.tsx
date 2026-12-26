import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Button, Card, PageTitle, Note, P, Reveal, Screen, success } from '../ui';
import { setToken, views } from '../session';
import { go } from '../nav';
import { PROBLEM, pendingFor, readCallback, sessionChanged } from '../staff-signin';

// Staff sign-in (website /sign-in). Staff sign in only through the Almash hub, with its two-step check. The hub is the
// identity provider, not a TokenRocket page: its sign-in opens in the phone's own browser through Linking (where the
// person's hub sign-in, passkeys and password manager live) and comes back to https://tokenrocket.ca/app/staff-callback. The app never
// sees the password or the second factor. The secret verifier stays in the Keychain or Keystore and never goes through
// the browser, so a code caught by another app is worthless. Break-glass local sign-in is website only.
const KEY = 'tokenrocket.staff-flow';
const opts: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
// one answer per link: the screen can be open twice (the sign-in page and the callback link), and a cold start replays it
const handled = new Set<string>();

export function StaffSignIn(_: { path?: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);

  const finish = useCallback(async (url: string | null | undefined) => {
    const cb = readCallback(url);
    if (!cb || !url || handled.has(url)) return;
    handled.add(url);
    if ('problem' in cb) { setMsg({ kind: 'bad', text: PROBLEM[cb.problem] }); return; }
    setBusy(true);
    const p = pendingFor(await SecureStore.getItemAsync(KEY, opts), cb);
    await SecureStore.deleteItemAsync(KEY, opts);
    const r = p.ok ? await views.post<{ token: string; expires_at: number; role: string }>('/auth/staff/exchange', { code: cb.code, verifier: p.verifier }) : null;
    setBusy(false);
    if (!p.ok) return setMsg({ kind: 'bad', text: PROBLEM[p.problem] });
    if (!r?.ok) return setMsg({ kind: 'bad', text: r?.error ?? PROBLEM.assertion });
    await setToken(r.data.token);
    success();
    setMsg({ kind: 'ok', text: 'Signed in.' });
    sessionChanged();
    go('/staff');
  }, []);

  useEffect(() => {
    Linking.getInitialURL().then(finish).catch(() => {});
    const s = Linking.addEventListener('url', (e) => { finish(e.url); });
    return () => s.remove();
  }, [finish]);

  const start = async () => {
    setBusy(true); setMsg(null);
    const r = await views.post<{ url: string; verifier: string; state: string }>('/auth/staff/start');
    if (!r.ok) { setBusy(false); return setMsg({ kind: 'bad', text: r.error }); }
    if (!/^https:\/\//.test(r.data.url)) { setBusy(false); return setMsg({ kind: 'bad', text: PROBLEM.setup }); }
    await SecureStore.setItemAsync(KEY, JSON.stringify({ verifier: r.data.verifier, state: r.data.state, at: Date.now() }), opts);
    setBusy(false);
    await Linking.openURL(r.data.url).catch(() => setMsg({ kind: 'bad', text: PROBLEM.hub }));
  };

  return (
    <Screen>
      <Reveal i={0}>
        <Card>
          <PageTitle>Staff sign-in</PageTitle>
          <P quiet>Staff sign in through the Almash hub with two-step sign-in.</P>
          {msg ? <Note kind={msg.kind}>{msg.text}</Note> : null}
          <Button title="Sign in with the Almash hub" onPress={start} busy={busy} />
          <Button kind="quiet" title="Back to the site" onPress={() => go('/')} />
        </Card>
      </Reveal>
    </Screen>
  );
}
