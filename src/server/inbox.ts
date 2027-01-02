import 'server-only';
import type { InboxDeps } from '@almash/kit/inbox';
import { DbError } from '@/lib/db/repo';
import { staffDbFor } from './chat';
import { investorDeps } from './investor';

type Go = <T>(call: 'staff_read' | 'staff_do', name: string, p?: Record<string, unknown>) => Promise<T>;
/** What the inbox needs (0154, kit inbox). `go` is the door of the person: the website's (door) or the app's (mobileDoor). The database decides what they see and may do. */
export async function inboxDeps(id: string, go: Go): Promise<InboxDeps> {
  const { name } = await go<{ name: string }>('staff_read', 'whoami');
  return {
    by: id, chat: staffDbFor((call, n, p) => go(call, n, p)), refusal: (e) => (e instanceof DbError ? e.message : null),
    read: (p) => go('staff_read', 'inbox', p), act: (p) => go('staff_do', 'inbox_do', p),
    email: { brand: investorDeps().brand, from: name, send: (p) => go('staff_do', 'lead_email', p) }
  };
}
