import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Field, PageTitle, H2, Note, P, Reveal, Row, Screen, Skeleton } from '../ui';
import { setToken, views } from '../session';
import { go } from '../nav';
import { dropFiles } from '../uploads';
import { menuFor } from '../portals/staff-nav';
import { sessionChanged } from '../staff-signin';
import { onSessionChange } from '../account-paths';
import { StaffGate } from './StaffGate';

// The staff menu: the pages this role sees, in the website portal's groups with a quick find, and Sign out. Signing out ends
// the hub session id on the server (app.session_revoke), so a copy of the token stops working too.
export function StaffMore() {
  const [role, setRole] = useState<string | null>(null);
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => {
    setMsg(null);
    const r = await views.get<{ roles: string[] }>('/session');
    if (r.ok) setRole(r.data.roles.find((x) => ['admin', 'sales', 'delivery', 'finance'].includes(x)) ?? ''); else setMsg(r.error);
  }, []);
  useEffect(() => { Promise.resolve().then(load); return onSessionChange(() => void load()); }, [load]);
  const signOut = async () => {
    setBusy(true);
    await dropFiles();
    const r = await views.post('/auth/staff/sign-out');
    setBusy(false);
    if (!r.ok && r.code !== 'auth') return setMsg(r.error);
    await setToken(null);
    sessionChanged();
    go('/sign-in');
  };
  const groups = role === null ? [] : menuFor(role, find);
  return (
    <StaffGate>
      <Screen>
        <PageTitle>Menu</PageTitle>
        {role === null ? (msg ? <Button title="Try again" onPress={load} /> : <Skeleton lines={6} />) : <>
          <Field label="Find a page" value={find} onChangeText={setFind} autoCapitalize="none" autoCorrect={false} />
          {groups.map((g, i) => <Reveal key={g.title} i={i}><Card><H2>{g.title}</H2>{g.pages.map(([label, href]) => <Row key={href} title={label} onPress={() => go(href)} />)}</Card></Reveal>)}
          {groups.length ? null : <P quiet>No page has that name.</P>}
        </>}
        {msg ? <Note kind="bad">{msg}</Note> : null}
        <Button kind="quiet" title="Sign out" onPress={signOut} busy={busy} />
      </Screen>
    </StaffGate>
  );
}
