import { StackActions, createNavigationContainerRef } from '@react-navigation/native';
import { Alert, Linking } from 'react-native';
import { split } from './path';
import { fromLeft, touched } from './split';
import { tabFor, type Tab } from './tabs';

// One place that opens a route. In-app routes ("/staff/leads/abc") push a view screen; a tab or filter of the page already on
// screen (the same path, another query) takes its place, so Back leaves the page. Mail and web links leave the app.
export const navRef = createNavigationContainerRef<{ View: { path: string }; Portals: undefined }>();

// A route that is one of this person's tabs switches the tabs (App.tsx takes it) and closes what was on top of them. It
// waits in `asked` when the tabs are not on screen yet (a link that opened the app).
let roles: string[] = [];
let asked: (Tab & { n: number }) | null = null;
let n = 1;
const listeners = new Set<() => void>();
export const setRoles = (r: string[]) => { roles = r; };
export const takeTab = () => { const t = asked; asked = null; return t; };
export const onTab = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export function openTab(to: string): boolean {
  const t = tabFor(to, roles);
  if (!t) return false;
  asked = { ...t, n: ++n };
  if (navRef.isReady()) { navRef.dispatch(StackActions.popTo('Portals')); for (const fn of [...listeners]) fn(); }
  return true;
}
export function go(to: string): void {
  if (/^(https?:|mailto:)/.test(to)) { Linking.openURL(to).catch(() => {}); return; }
  // a payment link opens the client's own wallet app; the page has the amount and the address to copy when there is none
  if (/^(bitcoin|ethereum|solana):/.test(to)) { Linking.openURL(to).catch(() => Alert.alert('No wallet app opened', 'Copy the amount and the address on this page into your wallet.')); return; }
  if (!navRef.isReady()) return;
  if (to === '/') return navRef.navigate('Portals');
  if (openTab(to)) return;
  if (fromLeft()) { touched(false); if (navRef.canGoBack()) navRef.dispatch(StackActions.popToTop()); navRef.dispatch(StackActions.push('View', { path: to })); return; }
  const now = navRef.getCurrentRoute();
  const same = now?.name === 'View' && split((now.params as { path: string }).path).path === split(to).path;
  navRef.dispatch(same ? StackActions.replace('View', { path: to }) : StackActions.push('View', { path: to }));
}
