import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, View, useWindowDimensions } from 'react-native';
import { NavigationContainer, DarkTheme, StackActions, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { PortalShell, type Portal } from '@almash/kit/native-app/PortalShell';
import { BarFrame, BarProvider } from '@almash/kit/native-app/bar';
import { ScreenGuard } from '@almash/kit/native-app/problem';
import { SafeAreaInsetsContext, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { OnTab, ThemeProvider, useTheme, Screen, H1, Button, Empty, Skeleton, P, space } from './src/ui';
import { api, biometricOn, dropSaved, getToken, platform, saveRoles, savedRoles, setToken, unlock, views } from './src/session';
import { refreshAlerts, taps } from './src/push';
import { glance } from './src/glance';
import { QUICK } from './src/quick';
import { UploadTray } from '@almash/kit/native-app/upload-parts';
import { PHONE, signedIn, uploads } from './src/uploads';
import { useAlertTaps, useGlance, useQuickActions } from '@almash/kit/native-app/useGlance';
import * as Notifications from 'expo-notifications';
import * as QuickActions from 'expo-quick-actions';
import { due, left } from './src/lock';
import { linkState } from './src/path';
import { useBar } from './src/bar';
import { go, navRef, onTab, openTab, setRoles as navRoles, takeTab } from './src/nav';
import { onSessionChange as onAccountChange } from './src/account-paths';
import { onSessionChange as onStaffChange } from './src/staff-signin';
import { screenFor } from './src/routes';
import { sideWidth, touched, underHomeBar } from './src/split';
import { ViewScreen } from './src/ViewScreen';
import { portalsFor } from './src/portals/shown';
import { publicPortal } from './src/portals/public';
import { clientPortal } from './src/portals/client';
import { investorPortal } from './src/portals/investor';
import { staffPortal } from './src/portals/staff';
import { adminPortal } from './src/portals/admin';

type Stack = { Portals: undefined; View: { path: string } };
const S = createNativeStackNavigator<Stack>();
/** The tab on screen, kept here so that folding, opening or turning the phone shows the same one again. */
let at = { portal: '', tab: '' };
let moved: (() => void) | null = null;
function Here({ portal, tab, children }: { portal: string; tab: string; children: ReactNode }) {
  useEffect(() => { at = { portal, tab }; moved?.(); }, [portal, tab]);
  return <OnTab.Provider value={true}><ScreenGuard>{children}</ScreenGuard></OnTab.Provider>;
}
const PORTALS: Portal[] = [...publicPortal, ...clientPortal, ...investorPortal, ...staffPortal, ...adminPortal].map((p) => ({ ...p, tabs: p.tabs.map((t) => ({ ...t, render: () => <Here key={t.id} portal={p.id} tab={t.id}>{t.render()}</Here> })) }));
const PLAY = 'https://play.google.com/store/apps/details?id=ca.tokenrocket.app';
// Links from emails and the web (universal links on tokenrocket.ca) open the matching screen, with the portals behind it.
const linking: LinkingOptions<Stack> = { prefixes: ['https://tokenrocket.ca', 'https://www.tokenrocket.ca', 'tokenrocket://', Linking.createURL('/')], getStateFromPath: (p) => {
  const s = linkState(p), top = s.routes[1];
  return top && 'params' in top && openTab(top.params.path) ? linkState('/') : s;
} };

/** Keeps content clear of the notch, the status bar, the home indicator and the sides (a phone on its side, an iPhone Duo's edge). */
function Safe({ children, top = true, bottom = true }: { children: ReactNode; top?: boolean; bottom?: boolean }) {
  const { c } = useTheme(), i = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: top ? i.top : 0, paddingBottom: bottom ? i.bottom : 0, paddingLeft: i.left, paddingRight: i.right }}>{children}</View>;
}

function Shell({ roles }: { roles: string[] }) {
  const [open, setOpen] = useState(() => takeTab() ?? (at.portal ? { ...at, n: 1 } : undefined));
  useEffect(() => onTab(() => { const t = takeTab(); if (t) setOpen(t); }), []);
  const { c } = useTheme(), i = useSafeAreaInsets();
  // the shell keeps the page and the tabs inside every edge itself, so the bar's colour reaches the screen's edges
  return <View style={{ flex: 1, backgroundColor: c.bg }}><PortalShell key={roles.join()} portals={portalsFor(PORTALS, roles)} roles={['public', ...roles]} open={open} edges={i} /></View>;
}
/** One column, or the portal on the left and what is opened from it on the right (src/split.ts). The stack stays mounted either way. */
function Columns({ side, roles, children }: { side: number; roles: string[]; children: ReactNode }) {
  const { c } = useTheme(), i = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: c.bg }}>
      {side ? (
        <View onTouchStart={() => touched(true)} style={{ width: side + i.left, borderRightWidth: 1, borderColor: c.line }}>
          <SafeAreaInsetsContext.Provider value={{ ...i, right: 0 }}><Shell roles={roles} /></SafeAreaInsetsContext.Provider>
        </View>) : null}
      <View key="stack" onTouchStart={() => touched(false)} style={{ flex: 1 }}>
        <SafeAreaInsetsContext.Provider value={side ? { ...i, left: 0 } : i}>{children}</SafeAreaInsetsContext.Provider>
      </View>
    </View>
  );
}

function Main({ roles }: { roles: string[] }) {
  navRoles(roles); // before the navigator reads a link
  const { c } = useTheme();
  const { width } = useWindowDimensions(), i = useSafeAreaInsets();
  const [portal, setPortal] = useState(at.portal);
  const side = roles.length ? sideWidth(width, i, portal || 'site') : 0;
  useEffect(() => { moved = () => setPortal(at.portal); moved(); return () => { moved = null; }; }, []);
  // a tapped alert and the icon's long-press menu open their page, as soon as there is a place to open it
  const [ready, setReady] = useState(false);
  const bar = useBar(roles);
  useAlertTaps(Notifications, taps, go, ready);
  useQuickActions(QuickActions, QUICK, roles, go, ready);
  // the website portal takes the whole width again, so what was open beside the other portal closes
  const was = useRef(side);
  useEffect(() => { if (was.current && !side && portal === 'site' && navRef.isReady() && navRef.canGoBack()) navRef.dispatch(StackActions.popToTop()); was.current = side; }, [side, portal]);
  return (
    <BarProvider bar={bar}>
    <NavigationContainer ref={navRef} onReady={() => setReady(true)} linking={linking} theme={{ ...DarkTheme, colors: { ...DarkTheme.colors, primary: c.ink, background: c.bg, card: c.card, text: c.text, border: c.line } }}>
      <S.Navigator layout={({ children }) => <Columns side={side} roles={roles}>{children}</Columns>} screenLayout={({ children }) => <ScreenGuard>{children}</ScreenGuard>}>
        <S.Screen name="Portals" options={{ headerShown: false, title: 'TokenRocket' }}>{() => (side
          ? <Safe><View style={{ flex: 1, justifyContent: 'center', padding: space.xl }}><Empty title="Nothing open yet" body="Choose something on the left and it opens here." /></View></Safe>
          : <Shell roles={roles} />)}</S.Screen>
        <S.Screen name="View" getId={({ params }) => params.path} options={{ headerShown: false }}>{({ route }) => { const path = route.params.path, C = screenFor(path); return <Safe top={false} bottom={!underHomeBar(platform, path)}><BarFrame at={{ path }}>{C ? <C path={path} /> : <ViewScreen path={path} />}</BarFrame></Safe>; }}</S.Screen>
      </S.Navigator>
    </NavigationContainer>
    </BarProvider>
  );
}

/** An alert can start the app behind the Lock Screen, where the sign-in cannot be read and Face ID cannot be asked. */
const onScreen = () => new Promise<void>((done) => {
  if (AppState.currentState === 'active') return done();
  const s = AppState.addEventListener('change', (a) => { if (a === 'active') { s.remove(); done(); } });
  // it may have come to the front between the first look and the listener
  if (AppState.currentState === 'active') { s.remove(); done(); }
});

function Root() {
  const [state, setState] = useState<'loading' | 'locked' | 'update' | 'ready'>('loading');
  const [away, setAway] = useState(false);
  const [roles, setRoles] = useState<string[]>([]);
  const offline = useRef(false);
  /** Who is signed in. With no connection the last known roles stay, so nobody looks signed out on a train. */
  const who = useCallback(async () => {
    if (!(await getToken())) { offline.current = false; setRoles([]); return saveRoles([]); }
    const s = await views.get<{ roles: string[] }>('/session');
    offline.current = !s.ok && s.code !== 'auth';
    if (s.ok) { if (!s.data.roles.length) await dropSaved(); setRoles(s.data.roles); saveRoles(s.data.roles); if (s.data.roles.includes('client')) refreshAlerts().catch(() => {}); }
    else if (s.code === 'auth') { await setToken(null); setRoles([]); saveRoles([]); }
    else setRoles(await savedRoles());
  }, []);
  const open = useCallback(async () => {
    await onScreen();
    if ((await getToken()) && !(await unlock())) return setState('locked');
    // open on the last known portals at once; the server's answer follows (it checks every page itself)
    const known = (await getToken()) ? await savedRoles() : [];
    if (known.length) { setRoles(known); setState('ready'); }
    await who();
    setState('ready');
  }, [who]);
  useEffect(() => { Promise.resolve().then(open); api.meta().then((m) => { if (!m.ok && m.code === 'update_app') setState('update'); }); }, [open]);
  // signing in, signing out or deleting the account (client, investor or staff) refreshes the portals at once
  useEffect(() => { const a = onAccountChange(who), s = onStaffChange(() => { void who(); void signedIn(); }); return () => { a(); s(); }; }, [who]);
  // away for more than a minute: ask for Face ID or fingerprint again when it is on (the staff pages ask by themselves)
  useEffect(() => {
    const s = AppState.addEventListener('change', async (a) => {
      if (a !== 'active') return left();
      if (offline.current) who();
      if (state === 'ready' && roles.length && !roles.includes('staff') && due() && (await biometricOn())) { setAway(true); if (await unlock()) setAway(false); }
    });
    return () => s.remove();
  }, [state, roles, who]);
  useGlance(glance, roles.join(), state === 'ready');
  if (state === 'loading') return <Safe><Screen><Skeleton lines={4} /></Screen></Safe>;
  if (state === 'update') return <Safe><Screen><H1>Update TokenRocket</H1><P quiet>This version is too old. Update it in the store, then open it again.</P>{platform === 'android' ? <Button title="Open Google Play" onPress={() => go(PLAY)} /> : null}</Screen></Safe>;
  if (state === 'locked') return <Safe><Screen><H1>TokenRocket is locked</H1><P quiet>Unlock with Face ID, your fingerprint or the phone passcode.</P><Button title="Unlock" onPress={open} /></Screen></Safe>;
  return (
    <View style={{ flex: 1 }}>
      <Main roles={roles} />
      <UploadTray box={uploads} user={PHONE} open={go} bottom={56} />
      {away ? <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><Safe><Screen><H1>TokenRocket is locked</H1><Button title="Unlock" onPress={async () => { if (await unlock()) setAway(false); }} /></Screen></Safe></View> : null}
    </View>
  );
}

export default function App() {
  return <SafeAreaProvider><ThemeProvider><StatusBar style="light" /><ScreenGuard><Root /></ScreenGuard></ThemeProvider></SafeAreaProvider>;
}
