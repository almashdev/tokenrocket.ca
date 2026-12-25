import { createElement } from 'react';
import type { Portal, TabIconName } from '@almash/kit/native-app/PortalShell';
import { InvestorView } from '../screens/InvestorView';
import { InvestorSignOut } from '../screens/InvestorSignIn';

// The investor portal's tabs (REQ-094), as the website's: Dashboard, Documents, Updates, and Sign out (the header button).
const view = (id: string, label: string, icon: TabIconName, path: string) => ({ id, label, icon, render: () => createElement(InvestorView, { path }) });
export const investorPortal: Portal[] = [{ id: 'investor', label: 'Investor portal', role: 'investor', tabs: [
  view('home', 'Dashboard', 'chart', '/investor'), view('documents', 'Documents', 'file', '/investor/documents'), view('updates', 'Updates', 'news', '/investor/updates'),
  { id: 'out', label: 'Sign out', icon: 'out', render: () => createElement(InvestorSignOut) }] }];
