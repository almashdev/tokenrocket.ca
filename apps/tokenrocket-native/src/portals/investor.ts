import { createElement } from 'react';
import type { Portal } from '@almash/kit/native-app/PortalShell';
import { InvestorView } from '../screens/InvestorView';
import { InvestorSignOut } from '../screens/InvestorSignIn';

// The investor portal's tabs (REQ-094), as the website's: Dashboard, Documents, Updates, and Sign out (the header button).
const view = (id: string, label: string, path: string) => ({ id, label, render: () => createElement(InvestorView, { path }) });
export const investorPortal: Portal[] = [{ id: 'investor', label: 'Investor portal', role: 'investor', tabs: [
  view('home', 'Dashboard', '/investor'), view('documents', 'Documents', '/investor/documents'), view('updates', 'Updates', '/investor/updates'),
  { id: 'out', label: 'Sign out', render: () => createElement(InvestorSignOut) }] }];
