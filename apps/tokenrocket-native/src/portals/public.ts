import { createElement } from 'react';
import type { Portal } from '@almash/kit/native-app/PortalShell';

// The public portal: what a visitor sees before and without signing in. Home is the website's home page (animated); the other tabs are
// server views of the same pages. More holds contact, chat, search, about, the guide, careers, legal and the sign-in entry.
// Screens load on first use (require at render), so this file imports under node --test.
const view = (path: string) => () => createElement(require('../screens/SiteView').SiteView, { path });
export const publicPortal: Portal[] = [{
  id: 'site', label: 'TokenRocket', role: 'public',
  tabs: [
    { id: 'home', label: 'Home', icon: 'home', render: () => createElement(require('../screens/SiteHome').SiteHome) },
    { id: 'services', label: 'Services', icon: 'services', render: view('/services') },
    { id: 'how', label: 'Process', icon: 'steps', render: view('/how-we-work') },
    { id: 'notes', label: 'Notes', icon: 'notes', render: view('/notes') },
    { id: 'more', label: 'More', icon: 'more', render: view('/more') }
  ]
}];
