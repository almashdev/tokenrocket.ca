import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ViewScreen as KitViewScreen } from '@almash/kit/native-app/ViewScreen';
import type { CustomBlocks } from '@almash/kit/native-app/Blocks';
import type { ViewDoc } from '@almash/kit/native-app/view';
import { useSavedReload } from '@almash/kit/native-app/saved-files';
import { getToken, setToken, views } from './session';
import { sessionChanged } from './account-paths';
import { go } from './nav';
import { glance } from './glance';
import { upload } from './files';
import { startHandoff } from './handoff';
import { split } from './path';
import { safeDoc, withControls, type More } from './safe-doc';
import { MultiPhoto } from '@almash/kit/native-app/upload-parts';
import { useUploads } from '@almash/kit/uploads';
import { pictureForms } from './picture-forms';
import { MOST_PICTURES, PAGE_PHOTO, reportGroup, sendReport, uploads, useSaved } from './uploads';
import { Button, Field, P, Unreached, space } from './ui';

// The one screen every website page and portal screen renders through (REQ-094): the kit's ViewScreen, wired to TokenRocket's
// API client, navigation, file upload and hand-off. Every document is checked first (safe-doc.ts), long lists get a search bar
// on the page, and the pull-down actions are also buttons at the end of it.
function SearchBar({ term, onSearch }: { term: string; onSearch: (t: string) => void }) {
  const [text, setText] = useState(term);
  return (
    <View style={{ gap: space.s }}>
      <Field label="Search this page" value={text} onChangeText={setText} returnKeyType="search" autoCapitalize="none" autoCorrect={false} maxLength={80} onSubmitEditing={() => onSearch(text.trim())} />
      {text.trim() || term ? <View style={{ flexDirection: 'row', gap: space.s }}>
        <Button title="Search" onPress={() => onSearch(text.trim())} />
        {term ? <Button kind="quiet" title="Clear" onPress={() => { setText(''); onSearch(''); }} /> : null}
      </View> : null}
    </View>
  );
}

/** The pictures of the bug report being written. */
function Pictures() {
  useUploads(uploads);
  return <MultiPhoto box={uploads} group={reportGroup()} sender="picture" max={MOST_PICTURES} maxMb={5} camera={false} label="Pictures (optional)" hint={`Up to ${MOST_PICTURES}. They are sent while you write.`} chooseLabel="Choose pictures" />;
}

/** `top` is drawn under the title and scrolls with the page (the Admin charts). */
export function ViewScreen({ path, extra, top }: { path: string; extra?: Record<string, string>; top?: ReactNode }) {
  const [term, setTerm] = useState(() => new URLSearchParams(split(path).query).get('q') ?? '');
  const [saved, setSaved] = useState(0);   // a picture or a report arrived: the page is read again, what was typed stays
  useSaved(() => setSaved((n) => n + 1));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const params = useMemo(() => ({ ...extra, q: term }), [extra, term, saved]);
  // the first load failed: the page is replaced by one clear message; trying again loads it afresh
  const [first, setFirst] = useState<{ ok: boolean; failed: string | null }>({ ok: false, failed: null });
  useSavedReload(!!first.failed, () => setFirst({ ok: false, failed: null }));
  const hasTop = !!top;
  const checked = useMemo(() => {
    const ready = (d: unknown): ViewDoc => { const x = withControls(pictureForms(safeDoc(d)), path); return hasTop ? { ...x, blocks: [{ t: 'custom', key: 'top' }, ...x.blocks] } : x; };
    return { ...views, get: async <T,>(p: string) => {
      const r = await views.get<T>(p);
      setFirst((s) => (s.ok ? s : { ok: r.ok || !!r.doc, failed: r.ok || r.doc ? null : r.error }));
      return r.ok ? { ...r, data: ready(r.data) as T } : r.doc ? { ...r, doc: ready(r.doc) } : r;
    }, post: async <T,>(p: string, body: unknown) => {
      const r = p.startsWith('/v/staff/bug-reports?') && p.includes('act=report') ? await sendReport(p, body) as Awaited<ReturnType<typeof views.post<T>>> : await views.post<T>(p, body);
      // an action can sign the person in (signing the proposal does, as on the website); it never replaces who is signed in
      const token = r.ok ? (r.data as { token?: unknown } | null)?.token : null;
      if (typeof token === 'string' && !(await getToken())) { await setToken(token); sessionChanged(); }
      // signed out on every device: this phone too, with what it kept
      if (r.ok && p.includes('act=sign_out_all')) { await setToken(null); sessionChanged(); }
      // a rate was held or a payment sent: the Lock Screen card shows it before the person leaves for their wallet
      if (r.ok && path.startsWith('/pay/')) void glance.run(true);
      return r;
    } };
  }, [path, hasTop]);
  const custom: CustomBlocks = {
    top: () => top,
    pictures: () => <Pictures />,
    photo: () => <MultiPhoto box={uploads} group={PAGE_PHOTO} sender="pagePhoto" alone max={1} maxMb={5} camera={false} label="Your photo" hint="It is saved as soon as it arrives. You can carry on." chooseLabel="Choose a photo" />,
    search: () => <SearchBar term={term} onSearch={setTerm} />,
    more: (props, ctx) => (
      <View style={{ gap: space.s, paddingTop: space.l }}>
        <P quiet>More</P>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {(props.items as More[]).map((a) => <Button key={a.id} kind="quiet" title={a.label} busy={ctx.busy && !!a.act} onPress={() => (a.act ? ctx.run(a.act) : a.to ? ctx.go(a.to) : undefined)} />)}
        </View>
      </View>
    )
  };
  if (first.failed) return <Unreached text={first.failed} onRetry={() => setFirst({ ok: false, failed: null })} />;
  return <KitViewScreen path={path} extra={params} views={checked} go={go} upload={upload} startHandoff={startHandoff} custom={custom} />;
}
