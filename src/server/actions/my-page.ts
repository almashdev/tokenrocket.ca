'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { DbError } from '@/lib/db/repo';
import { freshSite } from '@/lib/site';
import { door } from '../staff-session';
import type { FormState } from './case-studies';

/** Save the text of my personal page. What was typed stays on the form when the database refuses. */
export async function saveMyPage(_p: FormState, f: FormData): Promise<FormState> {
  const text = (k: string, max: number) => String(f.get(k) ?? '').slice(0, max);
  try { await door('staff_do', 'page_save', { handle: text('handle', 60), name: text('name', 200), headline: text('headline', 300), bio: text('bio', 3000), items: f.getAll('item').map(String).slice(0, 200) }); }
  catch (e) { return { ok: false, message: e instanceof DbError ? e.message : 'That did not save. Try again in a moment.' }; }
  freshSite();
  revalidatePath('/staff/my-page');
  redirect('/staff/my-page?done=1');
}
