import { createElement } from 'react';
import type { Portal } from '@almash/kit/native-app/PortalShell';
import { AdminView } from '../screens/AdminView';

// The admin portal's tabs (REQ-094). Overview, Clients, Money, Content, Team and Health each open a view; the hubs
// (/admin/hub/<group>) list the pages of the group, and every page opens from there.
const tab = (id: string, label: string, path: string) => ({ id, label, render: () => createElement(AdminView, { path }) });
export const adminPortal: Portal[] = [{ id: 'admin', label: 'Admin', role: 'admin', tabs: [
  tab('overview', 'Overview', '/admin'), tab('clients', 'Clients', '/admin/clients'), tab('money', 'Money', '/admin/hub/money'),
  tab('content', 'Content', '/admin/hub/content'), tab('team', 'Team', '/admin/hub/team'), tab('health', 'Health', '/admin/hub/health')] }];
