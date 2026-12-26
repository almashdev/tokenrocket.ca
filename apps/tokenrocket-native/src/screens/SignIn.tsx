import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Button, Card, Field, PageTitle, Note, P, Reveal, Screen, success } from '../ui';
import { api, getToken, setToken } from '../session';
import { go, navRef } from '../nav';
import { queryToken, sessionChanged } from '../account-paths';
import { ALMASH_FAILED, almashAnswer } from '../almash-signin';

// The Almash login: the secret verifier stays in the Keychain or Keystore, the browser only ever carries a one-time code.
const FLOW = 'tokenrocket.almash-flow';
const opts: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

// Sign in to the client account with the emailed link, like the site: ask for the link, open it on this phone (the
// link /account/verify?t=... opens this screen), done. No password to remember or lose. The link works once, for 20 minutes.
export function SignIn({ path = '/account/sign-in' }: { path?: string }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const t = queryToken(path), used = useRef(false);
  const enter = useCallback(async (token: string) => {
    await setToken(token);
    success();
    sessionChanged();
    if (navRef.isReady()) navRef.navigate('Portals');
  }, []);
  useEffect(() => {
    if (!t || used.current) return;
    used.current = true;
    (async () => {
      setBusy(true);
      const r = await api.exchange(t);
      setBusy(false);
      if (!r.ok) return setMsg({ kind: 'bad', text: 'That link was used already or ran out. Ask for a new one below.' });
      await enter(r.data.token);
    })();
  }, [t, enter]);
  // back from the Almash login in the phone's browser
  useEffect(() => {
    const a = almashAnswer(path);
    if (!a || used.current) return;
    used.current = true;
    (async () => {
      const verifier = await SecureStore.getItemAsync(FLOW, opts);
      await SecureStore.deleteItemAsync(FLOW, opts);
      if ('error' in a) return setMsg({ kind: 'bad', text: a.error });
      // the same link opened again after it worked: the person is signed in already
      if (!verifier) return (await getToken()) ? navRef.isReady() && navRef.navigate('Portals') : setMsg({ kind: 'bad', text: ALMASH_FAILED });
      setBusy(true);
      const r = await api.almashExchange(a.code, verifier);
      setBusy(false);
      if (!r.ok) return setMsg({ kind: 'bad', text: r.error });
      await enter(r.data.token);
    })();
  }, [path, enter]);
  const almash = async () => {
    setBusy(true); setMsg(null);
    const r = await api.almashStart();
    setBusy(false);
    if (!r.ok) return setMsg({ kind: 'bad', text: r.error });
    await SecureStore.setItemAsync(FLOW, r.data.verifier, opts);
    await Linking.openURL(r.data.url).catch(() => setMsg({ kind: 'bad', text: ALMASH_FAILED }));
  };
  const send = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setMsg({ kind: 'bad', text: 'Enter the email address your proposal was sent to.' });
    setBusy(true);
    const r = await api.sendLink(email.trim());
    setBusy(false);
    setMsg(r.ok ? { kind: 'ok', text: 'If that address has a client account, a sign-in link is on its way. Open it on this phone. It works once, for 20 minutes.' } : { kind: 'bad', text: r.error });
  };
  return (
    <Screen>
      <PageTitle>{t ? 'Sign in' : 'Sign in to your client account'}</PageTitle>
      <Reveal i={0}><Card>
        <P quiet>Enter the email address your proposal was sent to. We email you a link that signs you in: no password to remember.</P>
        <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="send" onSubmitEditing={send} />
        <Button title={busy ? 'Sending' : 'Email me a sign-in link'} onPress={send} busy={busy} />
        <Button kind="quiet" title="Continue with your Almash account" onPress={almash} disabled={busy} />
        {msg ? <Note kind={msg.kind}>{msg.text}</Note> : null}
      </Card></Reveal>
      <Reveal i={1}><P quiet>No account yet? Your account opens when you accept a proposal.</P></Reveal>
      <Button kind="quiet" title="Start a project" onPress={() => go('/contact')} />
    </Screen>
  );
}
