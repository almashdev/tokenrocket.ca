import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { PortalShell, type Portal } from '@almash/kit/native-app/PortalShell';
import { ScreenGuard } from '@almash/kit/native-app/problem';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { ThemeProvider, useTheme, Screen, H1, Button, Skeleton, P } from './src/ui';
import { api, biometricOn, getToken, platform, saveRoles, savedRoles, setToken, unlock, views } from './src/session';
import { onAlertTap, refreshAlerts } from './src/push';
import { due, left } from './src/lock';
import { linkState } from './src/path';
import { go, navRef } from './src/nav';
import { onSessionChange as onAccountChange } from './src/account-paths';
import { onSessionChange as onStaffChange } from './src/staff-signin';
import { screenFor } from './src/routes';
import { ViewScreen } from './src/ViewScreen';
import { portalsFor } from './src/portals/shown';
import { publicPortal } from './src/portals/public';
import { clientPortal } from './src/portals/client';
import { investorPortal } from './src/portals/investor';
import { staffPortal } from './src/portals/staff';
import { adminPortal } from './src/portals/admin';

type Stack = { Portals: undefined; View: { path: string } };
const S = createNativeStackNavigator<Stack>();
const PORTALS: Portal[] = [...publicPortal, ...clientPortal, ...investorPortal, ...staffPortal, ...adminPortal].map((p) => ({ ...p, tabs: p.tabs.map((t) => ({ ...t, render: () => <ScreenGuard key={t.id}>{t.render()}</ScreenGuard> })) }));
const PLAY = 'https://play.google.com/store/apps/details?id=ca.tokenrocket.app';
// Links from emails and the web (universal links on tokenrocket.ca) open the matching screen, with the portals behind it.
const linking: LinkingOptions<Stack> = { prefixes: ['https://tokenrocket.ca', 'https://www.tokenrocket.ca', 'tokenrocket://', Linking.createURL('/')], getStateFromPath: (p) => linkState(p) };

/** Keeps content clear of the notch, the status bar, the home indicator and the sides in landscape on a tablet. */
function Safe({ children, top = true }: { children: ReactNode; top?: boolean }) {
  const { c } = useTheme(), i = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: top ? i.top : 0, paddingBottom: i.bottom, paddingLeft: i.left, paddingRight: i.right }}>{children}</View>;
}

function Main({ roles }: { roles: string[] }) {
  const { c, dark } = useTheme();
  const base = dark ? DarkTheme : DefaultTheme;
  useEffect(() => onAlertTap(go), []);
  return (
    <NavigationContainer ref={navRef} linking={linking} theme={{ ...base, colors: { ...base.colors, primary: c.ink, background: c.bg, card: c.card, text: c.text, border: c.line } }}>
      <S.Navigator screenLayout={({ children }) => <ScreenGuard>{children}</ScreenGuard>}>
        <S.Screen name="Portals" options={{ headerShown: false, title: 'TokenRocket' }}>{() => <Safe><PortalShell key={roles.join()} portals={portalsFor(PORTALS, roles)} roles={['public', ...roles]} /></Safe>}</S.Screen>
        <S.Screen name="View" getId={({ params }) => params.path} options={{ title: '', headerBackTitle: 'Back' }}>{({ route }) => { const path = route.params.path, C = screenFor(path); return <Safe top={false}>{C ? <C path={path} /> : <ViewScreen path={path} />}</Safe>; }}</S.Screen>
      </S.Navigator>
    </NavigationContainer>
  );
}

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
    if (s.ok) { setRoles(s.data.roles); saveRoles(s.data.roles); if (s.data.roles.includes('client')) refreshAlerts().catch(() => {}); }
    else if (s.code === 'auth') { await setToken(null); setRoles([]); saveRoles([]); }
    else setRoles(await savedRoles());
  }, []);
  const open = useCallback(async () => {
    if ((await getToken()) && !(await unlock())) return setState('locked');
    // open on the last known portals at once; the server's answer follows (it checks every page itself)
    const known = (await getToken()) ? await savedRoles() : [];
    if (known.length) { setRoles(known); setState('ready'); }
    await who();
    setState('ready');
  }, [who]);
  useEffect(() => { Promise.resolve().then(open); api.meta().then((m) => { if (!m.ok && m.code === 'update_app') setState('update'); }); }, [open]);
  // signing in, signing out or deleting the account (client, investor or staff) refreshes the portals at once
  useEffect(() => { const a = onAccountChange(who), s = onStaffChange(who); return () => { a(); s(); }; }, [who]);
  // away for more than a minute: ask for Face ID or fingerprint again when it is on (the staff pages ask by themselves)
  useEffect(() => {
    const s = AppState.addEventListener('change', async (a) => {
      if (a !== 'active') return left();
      if (offline.current) who();
      if (state === 'ready' && roles.length && !roles.includes('staff') && due() && (await biometricOn())) { setAway(true); if (await unlock()) setAway(false); }
    });
    return () => s.remove();
  }, [state, roles, who]);
  if (state === 'loading') return <Safe><Screen><Skeleton lines={4} /></Screen></Safe>;
  if (state === 'update') return <Safe><Screen><H1>Update TokenRocket</H1><P quiet>This version is too old. Update it in the store, then open it again.</P>{platform === 'android' ? <Button title="Open Google Play" onPress={() => go(PLAY)} /> : null}</Screen></Safe>;
  if (state === 'locked') return <Safe><Screen><H1>TokenRocket is locked</H1><P quiet>Unlock with Face ID, your fingerprint or the phone passcode.</P><Button title="Unlock" onPress={open} /></Screen></Safe>;
  return (
    <View style={{ flex: 1 }}>
      <Main roles={roles} />
      {away ? <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><Safe><Screen><H1>TokenRocket is locked</H1><Button title="Unlock" onPress={async () => { if (await unlock()) setAway(false); }} /></Screen></Safe></View> : null}
    </View>
  );
}

function Bar() { const { dark } = useTheme(); return <StatusBar style={dark ? 'light' : 'dark'} />; }
export default function App() {
  return <SafeAreaProvider><ThemeProvider><Bar /><ScreenGuard><Root /></ScreenGuard></ThemeProvider></SafeAreaProvider>;
}
