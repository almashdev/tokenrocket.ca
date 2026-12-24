import { createElement } from 'react';
import type { Portal } from '@almash/kit/native-app/PortalShell';
import { AccountView } from '../screens/AccountView';
import { ClientHome } from '../screens/ClientHome';
import { Settings } from '../screens/Settings';

// The client portal's tabs (REQ-094), the website account menu's order: Projects, Updates, Rewards, Notifications, Profile
// (Profile holds Delete my account). A project, a proposal and a payment open from these as their own screens.
const view = (id: string, label: string, path: string) => ({ id, label, render: () => createElement(AccountView, { path }) });
export const clientPortal: Portal[] = [{ id: 'client', label: 'Client account', role: 'client', tabs: [
  { id: 'projects', label: 'Projects', render: () => createElement(ClientHome) }, view('updates', 'Updates', '/account/updates'), view('rewards', 'Rewards', '/account/rewards'),
  { id: 'notifications', label: 'Notifications', render: () => createElement(Settings, { path: '/account/notifications' }) },
  view('profile', 'Profile', '/account/profile')] }];
