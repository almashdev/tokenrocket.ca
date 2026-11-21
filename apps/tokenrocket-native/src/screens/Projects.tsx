import { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView } from 'react-native';
import { Button, Card as Box, Empty, Enter, H1, Note, P, Skeleton } from '../ui';
import { api } from '../session';
import type { Home, Me } from '../api';

const money = (cents: number, cur: string) => `${cur.toUpperCase()} ${(cents / 100).toFixed(2)}`;
// Your projects, what is next, and what you owe. Payment itself happens on the secure pay page (crypto), opened in the browser.
export function Projects({ openSupport }: { openSupport: () => void }) {
  const [h, setH] = useState<Home | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => {
    const [r, m] = await Promise.all([api.home(), api.me()]);
    if (r.ok) setH(r.data); else setErr(r.error);
    if (m.ok) setMe(m.data);
  }, []);
  useEffect(() => { Promise.resolve().then(load); }, [load]);
  if (!h && !err) return <Skeleton rows={3} height={96} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <H1>Your projects</H1>
      {err ? <Note kind="bad">{err}</Note> : null}
      {me && !me.terms_ok ? <Box><P>We updated our terms. Read and accept them to keep using your account.</P><Button title="Accept the updated terms" onPress={async () => { await api.termsAck(); await load(); }} /></Box> : null}
      {me?.checks.map((c) => <Note key={c.code} kind={c.severity === 'block' ? 'bad' : 'warn'}>{c.message} Open tokenrocket.ca/account/profile to fix it.</Note>)}
      {h?.projects.length ? h.projects.map((p, i) => (
        <Enter key={p.id} index={i}><Box><P>{p.project_name} ({p.number})</P><P quiet>Status: {p.status}</P>
          {p.next ? <P>Next: {p.next.title}, due {p.next.due_on}</P> : null}
          {p.open_cents > 0 ? <Note kind="warn">{money(p.open_cents, p.currency)} is due.</Note> : null}
          {p.to_answer > 0 ? <Note kind="warn">{p.to_answer} item(s) are waiting for your answer.</Note> : null}
          <Button title="Open on tokenrocket.ca" kind="quiet" onPress={() => Linking.openURL(`https://tokenrocket.ca/account/projects/${p.id}`)} /></Box></Enter>))
        : <Empty title="No projects yet" body="When you accept a proposal, your project shows here." />}
      <Button title="Message our team" kind="quiet" onPress={openSupport} />
    </ScrollView>
  );
}
