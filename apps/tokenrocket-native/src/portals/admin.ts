import { createElement } from 'react';
import type { Portal, TabIconName } from '@almash/kit/native-app/PortalShell';
import { AdminView } from '../screens/AdminView';

// The admin portal's tabs (REQ-094). Overview, Clients, Money, Content, Team and Health each open a view; the hubs
// (/admin/hub/<group>) list the pages of the group, and every page opens from there.
const tab = (id: string, label: string, icon: TabIconName, path: string) => ({ id, label, icon, render: () => createElement(AdminView, { path }) });
export const adminPortal: Portal[] = [{ id: 'admin', label: 'Admin', role: 'admin', tabs: [
  tab('overview', 'Overview', 'chart', '/admin'), tab('clients', 'Clients', 'people', '/admin/clients'), tab('money', 'Money', 'money', '/admin/hub/money'),
  tab('content', 'Content', 'page', '/admin/hub/content'), tab('team', 'Team', 'team', '/admin/hub/team'), tab('health', 'Health', 'health', '/admin/hub/health')] }];
