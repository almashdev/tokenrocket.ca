import { StackActions, createNavigationContainerRef } from '@react-navigation/native';
import { Linking } from 'react-native';
import { split } from './path';
import { fromLeft, touched } from './split';

// One place that opens a route. In-app routes ("/staff/leads/abc") push a view screen; a tab or filter of the page already on
// screen (the same path, another query) takes its place, so Back leaves the page. Mail and web links leave the app.
export const navRef = createNavigationContainerRef<{ View: { path: string }; Portals: undefined }>();
export function go(to: string): void {
  if (/^(https?:|mailto:)/.test(to)) { Linking.openURL(to).catch(() => {}); return; }
  if (!navRef.isReady()) return;
  if (to === '/') return navRef.navigate('Portals');
  if (fromLeft()) { touched(false); if (navRef.canGoBack()) navRef.dispatch(StackActions.popToTop()); navRef.dispatch(StackActions.push('View', { path: to })); return; }
  const now = navRef.getCurrentRoute();
  const same = now?.name === 'View' && split((now.params as { path: string }).path).path === split(to).path;
  navRef.dispatch(same ? StackActions.replace('View', { path: to }) : StackActions.push('View', { path: to }));
}
