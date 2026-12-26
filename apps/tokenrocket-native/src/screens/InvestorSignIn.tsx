import { useEffect, useRef, useState } from 'react';
import { Button, Card, Field, PageTitle, Note, P, Reveal, Screen, success } from '../ui';
import { setToken, views } from '../session';
import { go, navRef } from '../nav';
import { investorLinkToken, sessionChanged } from '../account-paths';

// The investor portal's own sign-in (kit investor): a one-time link to the address on the invitation. The emailed link
// (/investor/in/<token>) opens InvestorLink, which trades it for the app's signed 30-day investor token.
export function InvestorSignIn(_: { path?: string }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const send = async () => {
    if (!/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(email.trim())) return setMsg({ kind: 'bad', text: 'Enter the email address your invitation went to.' });
    setBusy(true);
    const r = await views.post<{ message?: string }>('/v/investor/sign-in?act=send', { email: email.trim() });
    setBusy(false);
    setMsg(r.ok ? { kind: 'ok', text: r.data.message ?? '' } : { kind: 'bad', text: r.error });
  };
  return (
    <Screen>
      <PageTitle>TokenRocket investor portal</PageTitle>
      <Reveal i={0}><Card>
        <Field label="Email address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" maxLength={254} returnKeyType="send" onSubmitEditing={send} />
        <Button title="Email me a sign-in link" onPress={send} busy={busy} />
        <P quiet>No password: each sign-in is a one-time link sent to the address on your invitation.</P>
        {msg ? <Note kind={msg.kind}>{msg.text}</Note> : null}
      </Card></Reveal>
    </Screen>
  );
}

/** The emailed investor link opened on this phone. */
export function InvestorLink({ path }: { path: string }) {
  const t = investorLinkToken(path), used = useRef(false);
  const [err, setErr] = useState<string | null>(t ? null : 'That sign-in link was used or has expired. Ask for a new one.');
  useEffect(() => {
    if (!t || used.current) return;
    used.current = true;
    (async () => {
      const r = await views.post<{ token?: string }>(`/v/investor/in/${t}?act=exchange`, {});
      if (!r.ok || !r.data.token) return setErr(r.ok ? 'That did not work. Try again.' : r.error);
      await setToken(r.data.token);
      success();
      sessionChanged();
      if (navRef.isReady()) navRef.navigate('Portals');
    })();
  }, [t]);
  return (
    <Screen>
      <PageTitle>{err ? 'Sign in' : 'Signing you in'}</PageTitle>
      {err ? <><Note kind="bad">{err}</Note><Button title="Ask for a new link" onPress={() => go('/investor/sign-in')} /></> : <P quiet>One moment.</P>}
    </Screen>
  );
}

/** Sign out of the investor portal on this phone: the database ends the session, then the token is forgotten. */
export function InvestorSignOut() {
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <PageTitle>Sign out</PageTitle>
      <P quiet>Sign out of the investor portal on this phone. You sign in again with a new emailed link.</P>
      <Button title="Sign out" busy={busy} onPress={async () => { setBusy(true); await views.post('/v/investor?act=sign_out', {}).catch(() => null); await setToken(null); setBusy(false); sessionChanged(); }} />
    </Screen>
  );
}
