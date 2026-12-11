import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, Text, View } from 'react-native';
import type { ViewDoc } from '@almash/kit/native-app/view';
import { Card, Skeleton, space, type, useTheme } from '../ui';
import { views } from '../session';
import { charts, share, wholes, type Chart } from './AdminChartData';

// Charts for the Admin pages (stats, KPIs, health, SEO, self-healing), drawn with plain Views: no chart library.
// Bars grow in once (skipped when the phone asks for reduced motion).
function Grow({ to, color, height }: { to: number; color: string; height: number }) {
  const { reduce } = useTheme();
  const v = useRef(new Animated.Value(reduce ? to : 0)).current;
  useEffect(() => { if (reduce) v.setValue(to); else Animated.timing(v, { toValue: to, duration: 240, useNativeDriver: false }).start(); }, [to, reduce, v]);
  return <Animated.View style={{ height, borderRadius: 4, backgroundColor: color, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />;
}
function GrowUp({ to, color }: { to: number; color: string }) {
  const { reduce } = useTheme();
  const v = useRef(new Animated.Value(reduce ? to : 0)).current;
  useEffect(() => { if (reduce) v.setValue(to); else Animated.timing(v, { toValue: to, duration: 240, useNativeDriver: false }).start(); }, [to, reduce, v]);
  return <Animated.View style={{ width: '100%', borderRadius: 3, backgroundColor: color, height: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />;
}

export function ChartView({ chart }: { chart: Chart }) {
  const { c } = useTheme();
  const color = (t: string) => (t === 'ok' ? c.ok : t === 'warn' ? c.warn : t === 'bad' ? c.bad : c.accent);
  const label = (text: string) => <Text style={{ color: c.text2, fontSize: type.small }} numberOfLines={1}>{text}</Text>;
  const summary = `${chart.title}: ${chart.points.map((p) => `${p.label} ${p.value}`).join(', ')}`;
  return (
    <View accessible accessibilityLabel={summary} style={{ gap: space.s }}>
      {chart.title ? <Text accessibilityRole="header" style={{ color: c.text, fontSize: type.body, fontWeight: '700' }}>{chart.title}</Text> : null}
      {chart.kind === 'bar' ? chart.points.map((p, i) => (
        <View key={i} style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><View style={{ flex: 1 }}>{label(p.label)}</View><Text style={{ color: c.text, fontSize: type.small, fontWeight: '600' }}>{p.detail ?? p.value}</Text></View>
          <View style={{ height: 10, borderRadius: 4, backgroundColor: c.surface }}><Grow to={share(p.value, chart.max)} color={color(p.tone)} height={10} /></View>
        </View>)) : null}
      {chart.kind === 'spark' ? (
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 56 }}>
            {chart.points.map((p, i) => <View key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}><GrowUp to={share(p.value, chart.max)} color={color(p.tone)} /></View>)}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{label(chart.points[0]?.label ?? '')}{label(chart.points[chart.points.length - 1]?.label ?? '')}</View>
        </View>) : null}
      {chart.kind === 'part' ? (
        <View style={{ gap: space.xs }}>
          <View style={{ flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: c.surface }}>
            {wholes(chart.points).map((w, i) => (w ? <View key={i} style={{ flex: w, backgroundColor: color(chart.points[i]!.tone) }} /> : null))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.m }}>{chart.points.map((p, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color(p.tone) }} />{label(`${p.label} ${p.value}`)}</View>))}</View>
        </View>) : null}
    </View>
  );
}

/** The charts of one Admin page. `path` is the page's route; the server answers `?chart=1` with the chart blocks only. */
export function AdminCharts({ path }: { path: string }) {
  const [list, setList] = useState<Chart[] | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => views.get<ViewDoc>(`/v${path}${path.includes('?') ? '&' : '?'}chart=1`).then((r) => { if (live && r.ok) setList(charts(r.data.blocks)); });
    load();
    const t = setInterval(load, 60000);
    return () => { live = false; clearInterval(t); };
  }, [path]);
  if (!list) return <View style={{ padding: space.l }}><Skeleton lines={2} /></View>;
  if (!list.length) return null;
  return (
    <ScrollView style={{ maxHeight: 240, flexGrow: 0 }} contentContainerStyle={{ padding: space.l, gap: space.l }}>
      <Card>{list.map((ch, i) => <View key={i} style={{ marginBottom: i < list.length - 1 ? space.l : 0 }}><ChartView chart={ch} /></View>)}</Card>
    </ScrollView>
  );
}
