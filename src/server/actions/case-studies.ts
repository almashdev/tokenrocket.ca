'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { figureRows } from '@/features/reports/rows';
import { DbError } from '@/lib/db/repo';
import { isLinkToken } from '@/lib/link-token';
import { freshSite } from '@/lib/site';
import { answerCase } from '../case-studies';
import { kickEmail } from '../email-pipeline';
import { rateKey } from '../request';
import { VIEW_ONLY, viewing } from '../view-as';
import { door } from '../staff-session';

// The forms that keep what a person typed when the database refuses: a results report, a case study, the client's approval.
export interface FormState { ok: boolean; message: string }
const said = (e: unknown) => ({ ok: false, message: e instanceof DbError ? e.message : 'That did not save. Try again in a moment.' });
const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').slice(0, max);
const UUID = /^[0-9a-f-]{36}$/;

/** Save a results report; `then` publish also publishes the draft. */
export async function saveReport(_p: FormState, f: FormData): Promise<FormState> {
  const project = text(f, 'project_id', 36), path = `/staff/projects/${UUID.test(project) ? project : ''}/reports`;
  let refused = '';
  try {
    const r = await door<{ id: string }>('staff_do', 'report_save', { project_id: project, id: text(f, 'id', 36), week: text(f, 'week', 10), summary: text(f, 'summary', 2000), next_steps: text(f, 'next_steps', 2000), note: text(f, 'note', 500), figures: figureRows((k) => String(f.get(k) ?? '')) });
    // saved but not published: the page shows the saved draft and says why, so the next press works on that draft
    if (f.get('then') === 'publish') await door('staff_do', 'report_publish', { id: r.id }).catch((e: unknown) => { refused = said(e).message; });
    freshSite();
    await kickEmail().catch(() => undefined);
  } catch (e) { return said(e); }
  revalidatePath(path);
  redirect(refused ? `${path}?error=${encodeURIComponent(refused)}` : `${path}?done=1`);
}

/** Save a case study; `then` send also emails it to the client. */
export async function saveCase(_p: FormState, f: FormData): Promise<FormState> {
  const id = text(f, 'id', 36), path = `/staff/case-studies/${UUID.test(id) ? id : ''}`;
  try {
    await door('staff_do', 'case_save', { id, title: text(f, 'title', 200), challenge: text(f, 'challenge', 3000), work: text(f, 'work', 6000), quote: text(f, 'quote', 600), quote_by: text(f, 'quote_by', 120), figures: f.getAll('figure').map(String).filter((x) => UUID.test(x)).slice(0, 12) });
    if (f.get('then') === 'send') { await door('staff_do', 'case_send', { id }); await kickEmail().catch(() => undefined); }
  } catch (e) { return said(e); }
  revalidatePath(path);
  redirect(`${path}?done=1`);
}

/** Publish or unpublish (Admin): the site's lists are read afresh. */
export async function publishCase(f: FormData): Promise<void> {
  const id = text(f, 'id', 36), path = `/staff/case-studies/${UUID.test(id) ? id : ''}`;
  let error = '';
  try { await door('admin_do', f.get('to') === 'publish' ? 'case_publish' : 'case_unpublish', { id }); freshSite(); } catch (e) { error = said(e).message; }
  revalidatePath(path);
  redirect(error ? `${path}?error=${encodeURIComponent(error)}` : `${path}?done=1`);
}

/** The client's answer on the private link: approve (with their words), decline or withdraw. */
export async function caseAnswer(_p: FormState, f: FormData): Promise<FormState> {
  if (await viewing()) return { ok: false, message: VIEW_ONLY };
  const token = text(f, 'token', 64), what = text(f, 'do', 10);
  if (!isLinkToken(token)) return { ok: false, message: 'This link does not work. Ask us for a new one.' };
  try {
    await answerCase(token, { do: what, sha256: text(f, 'sha256', 64), title: text(f, 'title', 200), challenge: text(f, 'challenge', 3000), work: text(f, 'work', 6000), quote: text(f, 'quote', 600), quote_by: text(f, 'quote_by', 120),
      show_name: f.get('show_name') === 'yes', public_name: text(f, 'public_name', 120), note: text(f, 'note', 1000) }, await rateKey(await headers()));
  } catch (e) { return said(e); }
  revalidatePath(`/approve/${token}`);
  redirect(`/approve/${token}`);
}
