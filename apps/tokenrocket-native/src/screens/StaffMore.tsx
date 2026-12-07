import { useEffect, useState } from 'react';
import { ScrollView } from 'react-native';
import { Button, Card, H1, Note, Reveal, Row, Screen, Skeleton } from '../ui';
import { setToken, views } from '../session';
import { go } from '../nav';
import { navFor } from '../portals/staff-nav';
import { sessionChanged } from '../staff-signin';
import { StaffGate } from './StaffGate';

// The staff menu: the website portal's top menu (src/features/portal/shell.tsx), the pages this role sees, and Sign out.
// Signing out ends the hub session id on the server (app.session_revoke), so a copy of the token stops working too.
export function StaffMore() {
  const [role, setRole] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { views.get<{ roles: string[] }>('/session').then((r) => { if (r.ok) setRole(r.data.roles.find((x) => ['admin', 'sales', 'delivery', 'finance'].includes(x)) ?? null); }); }, []);
  const signOut = async () => {
    setBusy(true);
    const r = await views.post('/auth/staff/sign-out');
    setBusy(false);
    if (!r.ok && r.code !== 'auth') return setMsg(r.error);
    await setToken(null);
    sessionChanged();
    go('/sign-in');
  };
  return (
    <StaffGate>
      <ScrollView>
        <Screen>
          <H1>Menu</H1>
          {role === null ? <Skeleton lines={6} /> : (
            <Reveal i={0}>
              <Card>{navFor(role).map(([label, href]) => <Row key={href} title={label} onPress={() => go(href)} />)}</Card>
            </Reveal>
          )}
          {msg ? <Note kind="bad">{msg}</Note> : null}
          <Button kind="quiet" title="Sign out" onPress={signOut} busy={busy} />
        </Screen>
      </ScrollView>
    </StaffGate>
  );
}
