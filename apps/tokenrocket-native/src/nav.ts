import { createNavigationContainerRef } from '@react-navigation/native';
import { Linking } from 'react-native';

// One place that opens a route. In-app routes ("/staff/leads/abc") push a view screen; mail and wallet links leave the app.
export const navRef = createNavigationContainerRef<{ View: { path: string }; Portals: undefined }>();
export function go(to: string): void {
  if (/^(https?:|mailto:|tel:)/.test(to)) { Linking.openURL(to).catch(() => {}); return; }
  if (navRef.isReady()) navRef.navigate('View', { path: to });
}
export { split } from './path';
