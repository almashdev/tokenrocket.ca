import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { AdminCharts } from './AdminChart';
import { ViewScreen } from '../ViewScreen';
import { StaffGate } from './StaffGate';
import { Note, space, success } from '../ui';
import { handleHandoff, lastHandoff, type HandoffDone } from '../handoff';

// Admin > SEO, with its charts, and where Connect Search Console comes back (https://tokenrocket.ca/app/seo-callback opens
// this screen). The hand-off itself is in handoff.ts; this screen shows how it ended and then the page as it now stands.
export function AdminSeo({ path }: { path: string }) {
  const back = /^\/(app\/)?seo-callback$/.test(path.split('?')[0]!);
  const [done, setDone] = useState<HandoffDone | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!back) return;
    let live = true;
    (async () => {
      const p = lastHandoff() ?? handleHandoff(await Linking.getInitialURL().catch(() => null));
      const r = p ? await p : { ok: false, text: 'Start the connection on this phone first.' };
      if (!live) return;
      if (r.ok) success();
      setDone(r); setN((x) => x + 1);
    })();
    return () => { live = false; };
  }, [back]);
  return (
    <StaffGate><View style={{ flex: 1 }}>
      {back && !done ? <View style={{ padding: space.l }}><Note kind="ok">Finishing the connection...</Note></View> : null}
      {done ? <View style={{ padding: space.l }}><Note kind={done.ok ? 'ok' : 'bad'}>{done.text}</Note></View> : null}
      <ViewScreen key={`v${n}`} path="/admin/seo" top={<AdminCharts path="/admin/seo" />} />
    </View></StaffGate>
  );
}
