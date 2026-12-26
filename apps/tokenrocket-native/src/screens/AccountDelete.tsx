import { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, PageTitle, Note, P, Reveal, Screen, success } from '../ui';
import { setToken, views } from '../session';
import { navRef } from '../nav';
import { queryToken, sessionChanged } from '../account-paths';

// The emailed Delete my account link (/account/delete?t=...) opens this screen. One button deletes the account (the same
// rule as the website: src/server/mobile-views/account-delete.ts). Then this phone signs out, alerts stop and the app
// shows the visitor's portal.
export function AccountDelete({ path }: { path: string }) {
  const t = queryToken(path);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const [done, setDone] = useState(false);
  const finish = async () => {
    setBusy(true);
    const r = await views.post<{ message?: string }>(`/v/account/delete?t=${encodeURIComponent(t ?? '')}&act=finish`, {});
    setBusy(false);
    if (!r.ok) return setMsg({ kind: 'bad', text: r.error });
    // the account's sessions ended in the database: forget the token when it was that account's
    const s = await views.get<{ roles: string[] }>('/session');
    if (!s.ok || !s.data.roles.length) await setToken(null);
    success();
    setDone(true);
    setMsg({ kind: 'ok', text: r.data.message ?? 'Your account is deleted.' });
    sessionChanged();
  };
  const ask = () => Alert.alert('Delete my account now', 'Delete your TokenRocket account now? This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete my account now', style: 'destructive', onPress: finish }]);
  return (
    <Screen>
      <PageTitle>{done ? 'Your account is deleted' : 'Delete your account'}</PageTitle>
      <Reveal i={0}><Card>
        {done ? <P>You are signed out on every device. We sent a confirmation by email.</P> : <>
          <P>Press the button to delete your TokenRocket client account now. You are signed out on every device. This cannot be undone.</P>
          {t ? <Button title="Delete my account now" onPress={ask} busy={busy} /> : <Note kind="bad">This link is not complete. Open it again from the email, or start again from your profile.</Note>}
        </>}
        {msg ? <Note kind={msg.kind}>{msg.text}</Note> : null}
      </Card></Reveal>
      {done ? <Button kind="quiet" title="Close" onPress={() => { if (navRef.isReady()) navRef.navigate('Portals'); }} /> : null}
    </Screen>
  );
}
