import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Frame } from '@almash/kit/native-app/Layout';
import { PullActionsList } from '@almash/kit/native-app/PullActions';
import { SavedLine, useSavedReload } from '@almash/kit/native-app/saved-files';
import type { ViewDoc } from '@almash/kit/native-app/view';
import { Blocks } from '@almash/kit/native-app/Blocks';
import { views } from '../session';
import { go } from '../nav';
import { Button, PageTitle, Note, Skeleton, Unreached, space, useTheme } from '../ui';
import { EnquiryForm } from './SiteEnquiry';

// /contact: the enquiry form, native. The server view (GET /v/contact) holds the intro, the links and the form fields; a link from the
// "Save and finish later" email (/contact?continue=...) fills the form from the saved draft. The form itself is SiteEnquiry.
export function SiteContact({ path }: { path: string }) {
  const { c } = useTheme();
  const [doc, setDoc] = useState<ViewDoc | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const load = useCallback(async () => {
    const r = await views.get<ViewDoc>(`/v${path}`);
    if (r.ok) { setDoc(r.data); setSavedAt(r.savedAt ?? null); setErr(null); } else setErr(r.error);
  }, [path]);
  useEffect(() => { Promise.resolve().then(load); }, [load]);
  useSavedReload(savedAt !== null || !!err, load);
  if (!doc && err) return <Unreached text={err} onRetry={load} />;
  if (!doc) return <View style={{ flex: 1, backgroundColor: c.bg, padding: space.l, gap: space.m }}><Skeleton lines={6} /></View>;
  const items = [{ k: 'h', t: 'h1' as const }, ...doc.blocks.map((b, i) => ({ k: String(i), b }))];
  return (
    <Frame style={{ backgroundColor: c.bg }}>
      <PullActionsList
        data={items}
        keyExtractor={(x) => x.k}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: space.l, paddingVertical: space.s }}>
            {'t' in item ? <PageTitle>{doc.title}</PageTitle> : item.b.t === 'form' ? <EnquiryForm form={item.b} kind="contact" path="/contact" /> : <Blocks blocks={[item.b]} go={go} run={async () => ({ ok: false })} busy={false} />}
          </View>)}
        actions={(doc.pull ?? []).map((a) => ({ id: a.id, label: a.label }))}
        onAction={(id) => { const a = doc.pull?.find((x) => x.id === id); if (a?.to) go(a.to); }}
        onRefresh={load}
        header={savedAt ? <SavedLine at={savedAt} /> : err ? <View style={{ padding: space.l }}><Note kind="bad">You are offline. Showing the last answer.</Note></View> : null}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: space.xxl }}
      />
    </Frame>
  );
}
