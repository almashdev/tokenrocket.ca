import { createElement } from 'react';
import type { Portal } from '@almash/kit/native-app/PortalShell';
import { StaffView } from '../screens/StaffView';
import { StaffMore } from '../screens/StaffMore';

// The staff portal's tabs (REQ-094): Today, Tasks, Replies (the Unanswered page, a word that fits a narrow tab) and Alerts as tabs, every other page of the website menu
// under Menu (filtered by role, like the website). Every role sees these four; the pages inside follow the role.
const page = (path: string) => () => createElement(StaffView, { path });
export const staffPortal: Portal[] = [{
  id: 'staff', label: 'Staff', role: 'staff', tabs: [
    { id: 'today', label: 'Today', render: page('/staff') },
    { id: 'tasks', label: 'Tasks', render: page('/staff/tasks') },
    { id: 'unanswered', label: 'Replies', render: page('/staff/unanswered') },
    { id: 'alerts', label: 'Alerts', render: page('/staff/alerts') },
    { id: 'menu', label: 'Menu', render: () => createElement(StaffMore) }
  ]
}];
