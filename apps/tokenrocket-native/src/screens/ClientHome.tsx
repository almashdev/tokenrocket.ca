import { useEffect, useState } from 'react';
import { ViewScreen } from '../ViewScreen';
import { canAskForAlerts, notNow, turnOnAlerts } from '../push';
import { Button, Card, H2, Note, P } from '../ui';

// The Projects tab. Once, when a client is signed in and has something to follow, it offers phone alerts and says what they
// are for; the phone's own question comes only after "Turn alerts on". Not now is remembered (Notifications has it too).
function AlertOffer() {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  useEffect(() => { canAskForAlerts().then(setShow).catch(() => {}); }, []);
  if (msg) return <Note kind={msg.ok ? 'ok' : 'warn'}>{msg.message}</Note>;
  if (!show) return null;
  return (
    <Card>
      <H2>Know when something needs you</H2>
      <P quiet>An alert when a proposal is ready, a milestone waits for your approval, an invoice is due or the team writes. You choose the topics in Notifications.</P>
      <Button title="Turn alerts on" busy={busy} onPress={async () => { setBusy(true); setMsg(await turnOnAlerts()); setBusy(false); }} />
      <Button kind="quiet" title="Not now" onPress={async () => { await notNow(); setShow(false); }} />
    </Card>
  );
}
export const ClientHome = () => <ViewScreen path="/account" top={<AlertOffer />} />;
