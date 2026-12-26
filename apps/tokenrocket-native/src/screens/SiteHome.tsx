import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, RefreshControl, ScrollView, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { ThemeProvider as KitTheme } from '@almash/kit/native-app/theme';
import { SavedLine, useSavedReload } from '@almash/kit/native-app/saved-files';
import type { Block, ViewDoc } from '@almash/kit/native-app/view';
import { Blocks } from '@almash/kit/native-app/Blocks';
import { useBarTitle } from '@almash/kit/native-app/bar';
import { useLayout } from '@almash/kit/native-app/Layout';
import { views } from '../session';
import { go } from '../nav';
import { brand } from '../theme';
import { countAt, parseCount, sectionAt, splitHead, splitSections } from '../site-logic';
import { Button, Card, Pressy, Skeleton, Unreached, space, type, useTheme } from '../ui';
import { EnquiryForm } from './SiteEnquiry';
import { LaunchTrack, RocketGlow, StarField } from './SiteRocket';

// The home page, native and animated like the website: the star field and the rocket behind six full-height sections (hero, services,
// how it works, results, about, contact). The rocket comes apart as each section arrives, the stars thicken, sections rise into view,
// the figures count up, the hero has its launch track, and the contact section holds the enquiry form. Text and order come from
// GET /v/ (src/server/mobile-views/site-pages.ts homeDoc), so they match the website. Reduced motion: everything still, sections shown at once.
const D = brand.dark, RED = D.ink2;
const GO: Record<string, number> = { 'Start a Project': 5, 'Explore Services': 1, 'Work With Us': 5 };

function Pill({ text }: { text: string }) {
  return <View style={{ alignSelf: 'flex-start', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 99, backgroundColor: D.accent, borderWidth: 1, borderColor: D.accent }}><Text style={{ color: RED, fontSize: type.small }}>{text}</Text></View>;
}
function Head({ text, big }: { text: string; big?: boolean }) {
  const [a, b] = splitHead(text);
  return <Text accessibilityRole="header" style={{ color: D.text, fontSize: big ? type.display : type.h1, lineHeight: big ? 40 : 32, fontWeight: '700' }}>{a}{b ? <Text style={{ color: RED }}>{b}</Text> : null}</Text>;
}
/** A section rising into view once: opacity and a 30 point lift, 600 ms, the website's `whileInView`. */
function Rise({ on, children, delay = 0 }: { on: boolean; children: React.ReactNode; delay?: number }) {
  const { reduce } = useTheme();
  const v = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  // the phone's reduced-motion answer arrives a moment after the first draw, so it also has to finish what started hidden
  useEffect(() => { if (reduce) v.setValue(1); else if (on) Animated.timing(v, { toValue: 1, duration: 600, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [on, reduce, v, delay]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] }}>{children}</Animated.View>;
}
function Count({ value, on }: { value: string; on: boolean }) {
  const { reduce } = useTheme();
  const p = parseCount(value);
  const [n, setN] = useState(reduce || !p ? (p?.n ?? 0) : 0);
  useEffect(() => {
    if (!p) return;
    if (reduce) { setN(p.n); return; }
    if (!on) return;
    let step = 0;
    const t = setInterval(() => { step += 1; setN(countAt(p.n, step)); if (step >= 60) clearInterval(t); }, 2000 / 60);
    return () => clearInterval(t);
  }, [on, p?.n, reduce]);
  return <Text style={{ color: RED, fontSize: type.display, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{p ? `${n}${p.after}` : value}</Text>;
}
function Cue({ onPress }: { onPress: () => void }) {
  const { reduce } = useTheme();
  const y = useRef(new Animated.Value(0)).current, o = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) { o.setValue(1); return; }
    Animated.timing(o, { toValue: 1, duration: 800, delay: 1000, useNativeDriver: true }).start();
    const l = Animated.loop(Animated.sequence([Animated.timing(y, { toValue: 8, duration: 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), Animated.timing(y, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, [reduce, o, y]);
  return <Animated.View style={{ alignSelf: 'center', opacity: o, transform: [{ translateY: y }] }}><Pressy onPress={onPress} label="Scroll to services"><View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 14, height: 14, borderRightWidth: 2, borderBottomWidth: 2, borderColor: D.text2, transform: [{ rotate: '45deg' }] }} /></View></Pressy></Animated.View>;
}
/** The small mark above the headline: the website draws it as a line drawing; here it fades and grows in. */
function Mark() {
  const { reduce } = useTheme();
  const v = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => { if (reduce) v.setValue(1); else Animated.timing(v, { toValue: 1, duration: 1200, delay: 150, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(); }, [reduce, v]);
  const line = { borderColor: D.ink, borderWidth: 2 };
  return (
    <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 48, height: 48, alignItems: 'center', opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
      <View style={{ width: 28, height: 40, ...line, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, alignItems: 'center', paddingTop: 12 }}><View style={{ width: 11, height: 11, borderRadius: 6, ...line }} /></View>
      <View style={{ position: 'absolute', left: 2, bottom: 4, width: 2, height: 14, backgroundColor: D.ink, transform: [{ rotate: '35deg' }] }} /><View style={{ position: 'absolute', right: 2, bottom: 4, width: 2, height: 14, backgroundColor: D.ink, transform: [{ rotate: '-35deg' }] }} />
    </Animated.View>
  );
}

export function SiteHome() {
  const { height, width } = useWindowDimensions(), { max } = useLayout();
  useBarTitle('TokenRocket');
  const [doc, setDoc] = useState<ViewDoc | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [seen, setSeen] = useState(0);
  const [wait, setWait] = useState(false);
  const tops = useRef<number[]>([]);
  const scroller = useRef<ScrollViewInstance>(null);
  const load = useCallback(async () => {
    const r = await views.get<ViewDoc>('/v/');
    if (r.ok) { setDoc(r.data); setSavedAt(r.savedAt ?? null); setErr(null); } else setErr(r.error);
  }, []);
  useEffect(() => { Promise.resolve().then(load); }, [load]);
  useSavedReload(savedAt !== null || !!err, load);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    setNow(sectionAt(y, height, tops.current));
    const last = tops.current.reduce((m, t, i) => (t < y + height - 80 ? i : m), 0);
    setSeen((s) => (last > s ? last : s));
  };
  const to = (i: number) => scroller.current?.scrollTo({ y: tops.current[i] ?? 0, animated: true });
  if (!doc && err) return <Unreached text={err} onRetry={load} />;
  if (!doc) return <View style={{ flex: 1, backgroundColor: D.bg, padding: space.l, gap: space.m }}><Skeleton lines={6} /></View>;
  const { sections } = splitSections(doc.blocks);
  const k = Math.min(0.32, width / 1100 + 0.1);
  const draw = (b: Block, i: number, si: number) => {
    if (b.t === 'badges') return <Pill key={i} text={b.items[0]?.text ?? ''} />;
    if (b.t === 'h1' || b.t === 'h2') return <Head key={i} text={b.text} big={b.t === 'h1'} />;
    if (b.t === 'quiet' && si === 0 && b.text.includes(' · ')) return <LaunchTrack key={i} />;
    if (b.t === 'button' && GO[b.label] !== undefined) return <Button key={i} kind={b.kind === 'quiet' ? 'quiet' : 'primary'} title={b.label} onPress={() => to(GO[b.label]!)} />;
    if (b.t === 'stats') return <View key={i} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>{b.items.map((x, j) => <View key={j} style={{ flexBasis: '47%', flexGrow: 1 }}><Card><Count value={x.value} on={seen >= si} /><Text style={{ color: D.text2, fontSize: type.small }}>{x.label}</Text></Card></View>)}</View>;
    if (b.t === 'form') return <EnquiryForm key={i} form={b} kind="home" path="/" />;
    return <Blocks key={i} blocks={[b]} go={go} run={async () => ({ ok: false })} busy={false} />;
  };
  return (
    <KitTheme theme={brand}>
      <View style={{ flex: 1, backgroundColor: D.bg }}>
        <StarField section={now} />
        {/* behind the words, and faint once there are words beside it */}
        <View pointerEvents="none" style={{ position: 'absolute', top: 12, right: -8, opacity: now === 0 ? 1 : 0.25 }}><RocketGlow section={now} k={k} /></View>
        <SavedLine at={savedAt} />
        <ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={32} keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={wait} onRefresh={async () => { setWait(true); await load(); setWait(false); }} tintColor={RED} />}>
          {sections.map((blocks, si) => (
            <View key={si} onLayout={(e) => { tops.current[si] = e.nativeEvent.layout.y; }} style={{ minHeight: height, width: '100%', maxWidth: max, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: space.l, paddingTop: si === 0 ? 96 : space.xxl, paddingBottom: space.xxl }}>
              {si === 0 ? <View style={{ gap: space.l }}><Mark />{blocks.map((b, i) => draw(b, i, si))}</View>
                : <Rise on={seen >= si}><View style={{ gap: space.l }}>{blocks.map((b, i) => draw(b, i, si))}</View></Rise>}
              {si === 0 ? <View style={{ marginTop: space.xl }}><Cue onPress={() => to(1)} /></View> : null}
            </View>))}
        </ScrollView>
      </View>
    </KitTheme>
  );
}
