'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { rpc, DbError } from '@/lib/db/repo';
import { requireStaff } from '@/server/staff-session';

// Admin > Self-healing and the Admin's email rules (0043, kit heal and admin-email-quiet): the staff id is the signed-in
// Admin's; the database checks the Admin again. A refusal comes back to the page in its own words.
const back = (ok: boolean, m: string): never => redirect(`/admin/self-healing?ok=${ok ? 1 : 0}&m=${encodeURIComponent(m)}`);
async function run(fn: 'heal_resolve' | 'heal_save_fix' | 'heal_playbook_toggle', p: Record<string, unknown>, done: string): Promise<void> {
  const me = await requireStaff(true);
  let error: string | null = null;
  try { await rpc(fn, { p_by: me.id, p }); } catch (e) { error = e instanceof DbError ? e.message : 'That did not work. Try again.'; }
  back(error === null, error ?? done);
}
export async function healResolve(f: FormData): Promise<void> { await run('heal_resolve', { incident: String(f.get('incident') ?? ''), note: String(f.get('note') ?? '') }, 'Resolved.'); }
export async function healSaveFix(f: FormData): Promise<void> { await run('heal_save_fix', { incident: String(f.get('incident') ?? ''), action: String(f.get('action') ?? '') }, 'Saved to the fix library and resolved.'); }
export async function healToggle(f: FormData): Promise<void> { await run('heal_playbook_toggle', { id: String(f.get('id') ?? ''), enabled: f.get('enabled') === 'true' }, f.get('enabled') === 'true' ? 'Switched on.' : 'Switched off.'); }
export async function emailRuleSet(f: FormData): Promise<void> {
  const me = await requireStaff(true);
  let error: string | null = null;
  try { await rpc('admin_email_rule_set', { p_by: me.id, p: { template: String(f.get('template') ?? ''), mode: String(f.get('mode') ?? '') || null } }); }
  catch (e) { error = e instanceof DbError ? e.message : 'That did not work. Try again.'; }
  if (error) redirect(`/admin/settings?error=${encodeURIComponent(error)}`);
  revalidatePath('/admin/settings');
}
