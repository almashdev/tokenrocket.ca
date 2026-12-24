import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { PortalShell, type Portal } from '@almash/kit/native-app/PortalShell';
import { ScreenGuard } from '@almash/kit/native-app/problem';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { ThemeProvider, useTheme, Screen, H1, Button, Skeleton, P } from './src/ui';
import { api, getToken, setToken, unlock, views } from './src/session';
import { refreshAlerts } from './src/push';
import { navRef } from './src/nav';
import { onSessionChange as onAccountChange } from './src/account-paths';
import { onSessionChange as onStaffChange } from './src/staff-signin';
import { screenFor } from './src/routes';
import { ViewScreen } from './src/ViewScreen';
import { publicPortal } from './src/portals/public';
import { clientPortal } from './src/portals/client';
import { investorPortal } from './src/portals/investor';
import { staffPortal } from './src/portals/staff';
import { adminPortal } from './src/portals/admin';

type Stack = { Portals: undefined; View: { path: string } };
const S = createNativeStackNavigator<Stack>();
const PORTALS: Portal[] = [...publicPortal, ...clientPortal, ...investorPortal, ...staffPortal, ...adminPortal];
// Links from emails and the web (universal links on tokenrocket.ca) open the matching screen in the app.
const linking: LinkingOptions<Stack> = { prefixes: ['https://tokenrocket.ca', 'tokenrocket://', Linking.createURL('/')], config: { screens: { View: { path: '*', parse: { path: (p: string) => `/${p}` }, stringify: { path: (p: string) => p.replace(/^\//, '') } } } } };

function Main({ roles }: { roles: string[] }) {
  const { c, dark } = useTheme();
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <NavigationContainer ref={navRef} linking={linking} theme={{ ...base, colors: { ...base.colors, primary: c.ink, background: c.bg, card: c.card, text: c.text, border: c.line } }}>
      <S.Navigator screenLayout={({ children }) => <ScreenGuard>{children}</ScreenGuard>}>
        <S.Screen name="Portals" options={{ headerShown: false }}>{() => <PortalShell portals={PORTALS} roles={['public', ...roles]} />}</S.Screen>
        <S.Screen name="View" options={{ title: '' }}>{({ route }) => { const C = screenFor(route.params.path); return C ? <C path={route.params.path} /> : <ViewScreen path={route.params.path} />; }}</S.Screen>
      </S.Navigator>
    </NavigationContainer>
  );
}

function Root() {
  const [state, setState] = useState<'loading' | 'locked' | 'update' | 'ready'>('loading');
  const [roles, setRoles] = useState<string[]>([]);
  const check = useCallback(async () => {
    const m = await api.meta();
    if (!m.ok && m.code === 'update_app') return setState('update');
    if (await getToken()) {
      if (!(await unlock())) return setState('locked');
      const s = await views.get<{ roles: string[] }>('/session');
      if (s.ok) { setRoles(s.data.roles); if (s.data.roles.includes('client')) refreshAlerts().catch(() => {}); }
      else if (s.code === 'auth') await setToken(null);
    }
    setState('ready');
  }, []);
  useEffect(() => { Promise.resolve().then(check); }, [check]);
  // signing in, signing out or deleting the account (client, investor or staff) refreshes the portals at once
  useEffect(() => { const a = onAccountChange(check), s = onStaffChange(check); return () => { a(); s(); }; }, [check]);
  // coming back to the app asks for Face ID or fingerprint again, when it is on
  useEffect(() => {
    if (state !== 'ready' || !roles.length) return;
    const s = AppState.addEventListener('change', (a) => { if (a === 'active') unlock().then((ok) => { if (!ok) setState('locked'); }); });
    return () => s.remove();
  }, [state, roles.length]);
  if (state === 'loading') return <Screen><Skeleton lines={4} /></Screen>;
  if (state === 'update') return <Screen><H1>Update TokenRocket</H1><P quiet>This version is too old. Update it in the store.</P></Screen>;
  if (state === 'locked') return <Screen><H1>TokenRocket is locked</H1><Button title="Unlock" onPress={check} /></Screen>;
  return <Main roles={roles} />;
}

export default function App() {
  return <SafeAreaProvider><ThemeProvider><StatusBar style="light" /><ScreenGuard><Root /></ScreenGuard></ThemeProvider></SafeAreaProvider>;
}
