import { createElement, type ComponentType } from 'react';

// Route table for the public site: website route pattern to a screen. A route with no entry here is drawn by the generic ViewScreen
// from its server view (src/server/mobile-views/site.ts), which is how /services, /crypto, /notes and the programmatic pages work.
// /chat is the live chat (the website's chat widget as a screen). Screens load on first use (require at render), so this table
// imports under node --test without the .tsx files.
type Screen = ComponentType<{ path: string }>;
const lazy = (load: () => Screen): Screen => (p) => createElement(load(), p);
export const siteRoutes: Array<[string, Screen]> = [
  ['/', lazy(() => require('./screens/SiteHome').SiteHome)],
  ['/contact', lazy(() => require('./screens/SiteContact').SiteContact)],
  ['/chat', lazy(() => require('./screens/SiteChat').SiteChat)]
];
