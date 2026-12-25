import { createElement } from 'react';
import type { Portal, TabIconName } from '@almash/kit/native-app/PortalShell';
import { AccountView } from '../screens/AccountView';
import { ClientHome } from '../screens/ClientHome';
import { Settings } from '../screens/Settings';

// The client portal's tabs (REQ-094), the website account menu's order: Projects, Updates, Rewards, Notifications, Profile
// (Profile holds Delete my account). A project, a proposal and a payment open from these as their own screens.
const view = (id: string, label: string, icon: TabIconName, path: string) => ({ id, label, icon, render: () => createElement(AccountView, { path }) });
export const clientPortal: Portal[] = [{ id: 'client', label: 'Client account', role: 'client', tabs: [
  { id: 'projects', label: 'Projects', icon: 'folder', render: () => createElement(ClientHome) }, view('updates', 'Updates', 'news', '/account/updates'), view('rewards', 'Rewards', 'gift', '/account/rewards'),
  { id: 'notifications', label: 'Alerts', icon: 'bell', render: () => createElement(Settings, { path: '/account/notifications' }) },
  view('profile', 'Profile', 'person', '/account/profile')] }];
