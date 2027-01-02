'use server';
import { passMailOn } from '@almash/kit/mail-in';
import { DbError } from '@/lib/db/repo';
import { currentStaff, door } from '../staff-session';

/** "This is a customer" (0157): an email that was set aside goes on as if it had just come in. The database checks the role and does it once. The page
 *  is not read again: the row would go, and with it the link to the conversation. */
export async function mailCustomer(id: string): Promise<{ ok: boolean; message?: string; url?: string }> {
  if (!(await currentStaff())) return { ok: false, message: 'Your session ended. Sign in again.' };
  try {
    return { ok: true, url: `/staff/inbox?c=lead:${await passMailOn((p) => door('staff_do', 'mail_customer', p), String(id))}` };
  } catch (e) {
    if (e instanceof DbError) return { ok: false, message: e.message };
    throw e;
  }
}
