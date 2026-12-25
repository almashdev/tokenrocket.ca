import type { QuickAction } from '@almash/kit/native-app/glance';

// The app icon's long-press menu by role (REQ-044). No React Native import: quick.test.ts checks every page.
const a = (id: string, title: string, symbol: string, path: string): QuickAction => ({ id, title, symbol, path });
/** The first list whose role the person has; at most four each. */
export const QUICK: ReadonlyArray<readonly [string, readonly QuickAction[]]> = [
  ['admin', [a('today', 'Today', 'sun.max', '/staff'), a('answers', 'Waiting for an answer', 'bubble.left', '/staff/unanswered'), a('payments', 'Payments', 'link', '/staff/payments'), a('approvals', 'Approvals', 'checkmark.seal', '/staff/approvals')]],
  ['finance', [a('today', 'Today', 'sun.max', '/staff'), a('payments', 'Payments', 'link', '/staff/payments'), a('approvals', 'Approvals', 'checkmark.seal', '/staff/approvals'), a('tasks', 'Tasks', 'checklist', '/staff/tasks')]],
  ['sales', [a('today', 'Today', 'sun.max', '/staff'), a('leads', 'Leads', 'person.2', '/staff/leads'), a('answers', 'Waiting for an answer', 'bubble.left', '/staff/unanswered'), a('tasks', 'Tasks', 'checklist', '/staff/tasks')]],
  ['delivery', [a('today', 'Today', 'sun.max', '/staff'), a('projects', 'Projects', 'briefcase', '/staff/projects'), a('answers', 'Waiting for an answer', 'bubble.left', '/staff/unanswered'), a('tasks', 'Tasks', 'checklist', '/staff/tasks')]],
  ['client', [a('projects', 'My projects', 'briefcase', '/account'), a('updates', 'Updates', 'bell', '/account/updates'), a('guide', 'Client guide', 'book', '/guide'), a('new', 'Start a project', 'paperplane', '/contact')]],
  ['investor', [a('room', 'Investor room', 'building.columns', '/investor'), a('documents', 'Documents', 'doc.text', '/investor/documents'), a('news', 'Updates', 'bell', '/investor/updates')]],
  ['public', [a('new', 'Start a project', 'paperplane', '/contact'), a('services', 'Services', 'square.grid.2x2', '/services'), a('search', 'Search', 'magnifyingglass', '/search'), a('signin', 'Client sign-in', 'person', '/account/sign-in')]]
];
