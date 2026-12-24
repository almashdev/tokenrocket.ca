import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { type, useTheme } from '../ui';
import { LAUNCH, glow, partsFor, skyColour, starCount, starPool } from '../site-logic';
// the colours of the drawing itself, the same as the website's rocket (src/features/site rocket)
const ART = { red: '#dc2626', redDark: '#991b1b', redDeep: '#7f1d1d', redLit: '#ef4444', redPale: '#f87171', steel: '#4b5563', steelDark: '#374151', steelDeep: '#1f2937', steelLit: '#9ca3af', glass: '#1e3a8a', fire: '#f97316', fireLit: '#fbbf24', fireCore: '#fef3c7', white: '#fff', sky: '#0b0f1a', edge: 'rgba(255,255,255,0.3)', track: 'rgba(255,255,255,0.15)', faint: 'rgba(255,255,255,0.5)' }; // style-allow: the rocket drawing's own colours

// The home page's animated layer, drawn with plain views (no SVG, no animation library): the star field, the rocket that comes apart
// as the sections go by, and the launch track in the hero. Transform and opacity only, native driver. Under reduced motion the
// stars stand still, the rocket stays whole and the launch track is fully lit, the same as the website.
const ease = Easing.inOut(Easing.quad);
const loop = (v: Animated.Value, to: number, ms: number, delay = 0) =>
  Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: to, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));

const POOL = starPool(230);
export function StarField({ section }: { section: number }) {
  const { reduce } = useTheme();
  const tw = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  useEffect(() => {
    if (reduce) return;
    const a = [loop(tw[0]!, 1, 1500), loop(tw[1]!, 1, 1500, 500), loop(tw[2]!, 1, 1500, 1000)];
    a.forEach((x) => x.start());
    return () => a.forEach((x) => x.stop());
  }, [reduce, tw]);
  const stars = POOL.slice(0, starCount(section));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: skyColour(section) }]}>
      {stars.map((s, i) => (
        <Animated.View key={i} style={{ position: 'absolute', left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, borderRadius: s.size, backgroundColor: ART.white, opacity: reduce ? 0.65 : tw[s.group]!.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }} />
      ))}
    </View>
  );
}

// The rocket in the website's own 200 by 440 units, drawn at `k` points per unit.
const RED = ART.red, DEEP = ART.redDark, DARK = ART.redDeep, LIGHT = ART.redLit, METAL = ART.steel, DARKMETAL = ART.steelDeep;
export function Rocket({ section, k }: { section: number; k: number }) {
  const { reduce } = useTheme();
  const p = partsFor(section);
  const a = useRef({ nose: new Animated.Value(0), upper: new Animated.Value(0), lower: new Animated.Value(0), finL: new Animated.Value(0), finR: new Animated.Value(0), engine: new Animated.Value(0), flame: new Animated.Value(0), fy: new Animated.Value(1), fx: new Animated.Value(1), float: new Animated.Value(0), flick: new Animated.Value(0) }).current;
  useEffect(() => {
    const go = (v: Animated.Value, to: number, ms = 700, delay = 0) => (reduce ? v.setValue(to) : Animated.timing(v, { toValue: to, duration: ms, delay, easing: ease, useNativeDriver: true }).start());
    go(a.nose, p.nose); go(a.upper, p.upper); go(a.lower, p.lower); go(a.finL, p.finL); go(a.finR, p.finR, 700, 80); go(a.engine, p.engine); go(a.flame, p.flame, 900);
    go(a.fy, p.flameY, 500); go(a.fx, p.flameX, 500);
  }, [section, reduce]);
  useEffect(() => {
    if (reduce || section !== 0) { a.float.setValue(0); a.flick.setValue(0); return; }
    const f = loop(a.float, 1, 2200), l = loop(a.flick, 1, 280);
    f.start(); l.start();
    return () => { f.stop(); l.stop(); };
  }, [section, reduce, a]);
  const u = (n: number) => n * k;
  const fly = (v: Animated.Value, dy: number, rot = 0, dx = 0) => ({ opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, u(dx)] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, u(dy)] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${rot}deg`] }) }] });
  const box = (x: number, y: number, w: number, h: number, bg: string, extra: object = {}) => ({ position: 'absolute' as const, left: u(x), top: u(y), width: u(w), height: u(h), backgroundColor: bg, ...extra });
  const tri = (x: number, y: number, w: number, h: number, color: string, down = false) => ({ position: 'absolute' as const, left: u(x + w / 2), top: u(y), width: 0, height: 0, borderLeftWidth: u(w / 2), borderRightWidth: u(w / 2), borderLeftColor: 'transparent', borderRightColor: 'transparent', ...(down ? { borderTopWidth: u(h), borderTopColor: color } : { borderBottomWidth: u(h), borderBottomColor: color }) });
  const fh = 93; // the outer flame's height in units: the flame scales from its top edge
  const flameT = (h: number) => [{ translateY: Animated.multiply(Animated.subtract(a.fy, 1), u(h / 2)) }, { scaleY: a.fy }, { scaleX: a.fx }];
  const column = (x: number, w: number, y: number, h: number) => [[0.1, DEEP], [0.25, RED], [0.3, LIGHT], [0.25, RED], [0.1, DEEP]].reduce<{ at: number; els: React.ReactNode[] }>((m, [f, c], i) => ({ at: m.at + (f as number), els: [...m.els, <View key={i} style={box(x + w * m.at, y, w * (f as number), h, c as string)} />] }), { at: 0, els: [] }).els;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: u(200), height: u(440) }}>
      <Animated.View style={{ width: u(200), height: u(440), transform: [{ translateY: a.float.interpolate({ inputRange: [0, 1], outputRange: [0, -u(12)] }) }] }}>
        <Animated.View style={[StyleSheet.absoluteFill, fly(a.nose, -500, -4)]}>
          <View style={tri(80, 8, 40, 72, RED)} />
          <View style={box(99, 2, 2, 6, ART.steelLit)} /><View style={box(97.5, -0.5, 5, 5, RED, { borderRadius: u(3) })} />
          <View style={box(80, 76, 40, 5, DARK)} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, fly(a.upper, -480, 3)]}>
          {column(80, 40, 80, 85)}
          <View style={box(80, 92, 40, 5, DARK)} /><View style={box(80, 135, 40, 4, DARK)} />
          <View style={box(90, 96, 20, 24, ART.glass, { borderRadius: u(12), borderWidth: Math.max(1, u(1.5)), borderColor: ART.steelDark })} /><View style={box(93, 101, 7, 8, ART.edge, { borderRadius: u(4) })} />
          <View style={box(77, 148, 5, 8, METAL, { borderRadius: u(1) })} /><View style={box(118, 148, 5, 8, METAL, { borderRadius: u(1) })} /><View style={box(80, 161, 40, 5, ART.steelDark)} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, fly(a.lower, -460, -3)]}>
          {column(80, 40, 165, 100)}
          <View style={box(80, 180, 40, 22, DEEP, { opacity: 0.6 })} /><View style={box(85, 184, 30, 14, 'rgba(0,0,0,0.45)', { borderRadius: u(2) })} />
          <View style={box(90, 187, 3, 9, LIGHT)} /><View style={box(88, 187, 6, 2, LIGHT)} /><View style={box(96, 187, 5, 9, LIGHT, { borderRadius: u(3), opacity: 0.8 })} />
          <View style={box(80, 225, 40, 4, DARK, { opacity: 0.8 })} /><View style={box(116, 210, 6, 12, METAL, { borderRadius: u(2) })} /><View style={box(80, 257, 40, 6, ART.steelDark)} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, fly(a.finL, -420, -12, -35)]}><View style={box(55, 215, 16, 111, RED, { borderWidth: Math.max(1, u(1.5)), borderColor: DARK, transform: [{ rotate: '22deg' }] })} /></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, fly(a.finR, -420, 12, 35)]}><View style={box(129, 215, 16, 111, RED, { borderWidth: Math.max(1, u(1.5)), borderColor: DARK, transform: [{ rotate: '-22deg' }] })} /></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, fly(a.engine, -400)]}>
          <View style={{ position: 'absolute', left: u(82), top: u(263), width: u(36), height: 0, borderBottomWidth: u(69), borderLeftWidth: u(20), borderRightWidth: u(20), borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: DARKMETAL }} />
          <View style={box(62, 328, 76, 9, ART.steelDark, { borderRadius: u(5), borderWidth: Math.max(1, u(2)), borderColor: METAL })} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: Animated.multiply(a.flame.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), a.flick.interpolate({ inputRange: [0, 1], outputRange: [1, 0.94] })), transform: [{ translateY: a.flame.interpolate({ inputRange: [0, 1], outputRange: [0, -u(500)] }) }] }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: flameT(fh) }]}>
            <View style={{ ...tri(72, 332, 56, fh, ART.fire, true), opacity: 0.88 }} />
            <View style={{ ...tri(78, 332, 44, 80, ART.fireLit, true), opacity: 0.7 }} />
            <View style={{ ...tri(85, 332, 30, 63, ART.fireCore, true), opacity: 0.85 }} />
            <View style={{ ...tri(91, 332, 18, 42, ART.white, true), opacity: 0.6 }} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
/** The rocket with its red glow behind it, which grows as the page goes on. */
export function RocketGlow({ section, k }: { section: number; k: number }) {
  return (
    <View style={{ width: 200 * k, height: 440 * k, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: 160 * k, height: 300 * k, borderRadius: 150 * k, backgroundColor: ART.red, opacity: glow(section) }} />
      <Rocket section={section} k={k} />
    </View>
  );
}

// The hero's launch track: Strategy, Community, Launch, Orbit light up one after another along a line, then start over (8 seconds).
export function LaunchTrack() {
  const { reduce } = useTheme();
  const v = useRef(LAUNCH.map(() => new Animated.Value(0))).current;
  const line = useRef(new Animated.Value(0)).current;
  const W = 260;
  useEffect(() => {
    if (reduce) { v.forEach((x) => x.setValue(1)); line.setValue(1); return; }
    const t = (x: Animated.Value, to: number, ms: number) => Animated.timing(x, { toValue: to, duration: ms, easing: ease, useNativeDriver: true });
    const runs = v.map((x, i) => Animated.sequence([Animated.delay(i * 1600), Animated.loop(Animated.sequence([t(x, 1, 480), Animated.delay(4320), t(x, 0, 800), Animated.delay(2400)]))]));
    const l = Animated.loop(Animated.sequence([t(line, 1, 5600), Animated.delay(2400), Animated.timing(line, { toValue: 0, duration: 1, useNativeDriver: true })]));
    runs.forEach((r) => r.start()); l.start();
    return () => { runs.forEach((r) => r.stop()); l.stop(); };
  }, [reduce, v, line]);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: W, marginTop: 8 }}>
      <View style={{ position: 'absolute', left: 6, right: 6, top: 6, height: 2, backgroundColor: ART.track, overflow: 'hidden' }}>
        <Animated.View style={{ height: 2, width: '100%', backgroundColor: RED, transform: [{ translateX: line.interpolate({ inputRange: [0, 1], outputRange: [-(W - 12), 0] }) }] }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {LAUNCH.map((name, i) => (
          <View key={name} style={{ alignItems: 'center', gap: 8 }}>
            <View style={{ width: 13, height: 13 }}>
              <View style={{ position: 'absolute', width: 13, height: 13, borderRadius: 7, backgroundColor: ART.sky, borderWidth: 2, borderColor: ART.edge }} />
              <Animated.View style={{ position: 'absolute', width: 13, height: 13, borderRadius: 7, backgroundColor: RED, borderWidth: 2, borderColor: ART.redPale, opacity: v[i]!, transform: [{ scale: v[i]!.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }] }} />
            </View>
            <View>
              <Text style={{ fontSize: type.small, letterSpacing: 1, textTransform: 'uppercase', color: ART.faint }}>{name}</Text>
              <Animated.Text style={{ position: 'absolute', fontSize: type.small, letterSpacing: 1, textTransform: 'uppercase', color: ART.white, opacity: v[i]! }}>{name}</Animated.Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
