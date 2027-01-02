import 'server-only';
import type { ActResult, ViewDoc } from '@almash/kit/native-app/view';
import { rpc } from '@/lib/db/repo';
import { env } from '@/lib/env';
import type { ProjectReports } from '@/features/account/reports';
import { BUSINESS, investorFeedItems, investorFileUrl, investorView, type InvestorFile } from '../investor';
import { readClient } from '../client-session';
import { walletReady } from '../wallet';
import { refuse, view, type Ctx } from './index';
import { mobileDoor } from './staff-auth';
import { file, reader } from './account';
import * as B from './account-build';
import { notifyDoc, viewedDoc, type NotifyPrefs, type Viewed } from './view-as-doc';

// View as in the app (0163): the same pages as /account and /investor, read through app.view_as_read with the Admin's own sign-in. There is no
// client token here, so no action of the account exists under these addresses: only a file, a library document and Stop.
const UUID = /^[0-9a-f-]{36}$/;
const clock = (at: string) => new Date(at).toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Toronto' });
/** The open view, or the page that says it ended. The database checks the Admin, the time and the account on every read. */
async function viewed(c: Ctx, kind: Viewed['kind'] | null): Promise<Viewed> {
  const id = c.params.view ?? '';
  const w = UUID.test(id) ? await rpc<Omit<Viewed, 'view'>>('view_as_read', { p_view: id, p_staff: c.staff!.id, p_name: 'who' }).catch(() => null) : null;
  if (!w || (kind && w.kind !== kind)) return refuse('not_found', 'This view has ended. Open the account again from Clients.', 404);
  c.view = { view: id, staff: c.staff!.id };
  return { ...w, view: id };
}
const stop = async (c: Ctx): Promise<ActResult> => {
  const w = await viewed(c, null).catch(() => null);
  await mobileDoor(c.staff!, 'admin_do', 'view_as_end', { id: c.params.view });
  return { message: 'You stopped viewing the account.', to: w?.kind === 'investor' ? '/admin/investors' : '/admin/clients' };
};
const acts = {
  stop,
  file: async (c: Ctx) => { await viewed(c, 'client'); return file(c); },
  open: async (c: Ctx): Promise<ActResult> => {
    await viewed(c, 'investor');
    const item = typeof c.body.item === 'string' && UUID.test(c.body.item) ? c.body.item : null;
    const f = item ? await investorView<InvestorFile | null>(c.view!, 'investor_file', item).catch(() => null) : null, to = f ? await investorFileUrl(f) : null;
    return to ? { to: new URL(to, env.appUrl).toString() } : refuse('not_found', 'That document was not found.', 404);
  }
};
const clientPage = (at: string, build: (c: Ctx) => Promise<ViewDoc>) => view({ route: `/admin/view-as/:view${at}`, auth: 'admin', acts, get: async (c) => {
  const w = await viewed(c, 'client');
  return viewedDoc(await build(c), w, at.includes(':') ? '' : at, clock(w.until));
} });
const id = (c: Ctx) => (UUID.test(c.params.id ?? '') ? c.params.id! : refuse('not_found', 'That project was not found.', 404));

const library = (c: Ctx) => investorView<B.InvLibrary>(c.view!, 'investor_library'), me = (c: Ctx) => investorView<B.InvMe>(c.view!, 'investor_me');
// the first page and Updates exist in both accounts, so one address answers for the kind of the view
view({ route: '/admin/view-as/:view', auth: 'admin', acts, get: async (c) => {
  const w = await viewed(c, null), r = reader(c);
  if (w.kind === 'investor') { const [m, l] = await Promise.all([me(c), library(c)]); return viewedDoc(B.investorHomeDoc(BUSINESS, m, l, investorFeedItems()), w, '', clock(w.until)); }
  const [m, h, k] = await Promise.all([readClient<B.Me>(r, 'me'), readClient<B.Home>(r, 'home'), readClient<B.Check[]>(r, 'checks').catch(() => [])]);
  return viewedDoc(B.homeDoc(m, h, k), w, '', clock(w.until));
} });
view({ route: '/admin/view-as/:view/updates', auth: 'admin', acts, get: async (c) => {
  const w = await viewed(c, null);
  return viewedDoc(w.kind === 'investor' ? B.investorUpdatesDoc(BUSINESS, await me(c), investorFeedItems()) : B.updatesDoc((await readClient<B.Home>(reader(c), 'home')).updates), w, '/updates', clock(w.until));
} });
view({ route: '/admin/view-as/:view/documents', auth: 'admin', acts, get: async (c) => {
  const w = await viewed(c, 'investor');
  return viewedDoc(B.investorDocsDoc(await library(c)), w, '/documents', clock(w.until));
} });
clientPage('/projects/:id', async (c) => { const p = await readClient<B.Project | null>(reader(c), 'project', id(c)); return p ? B.projectDoc(p, walletReady()) : refuse('not_found', 'That project was not found.', 404); });
clientPage('/projects/:id/reports', async (c) => { const p = await readClient<ProjectReports | null>(reader(c), 'reports', id(c)); return p ? B.reportsDoc(p, c.query.get('week')) : refuse('not_found', 'That project was not found.', 404); });
clientPage('/rewards', async (c) => { const r = await readClient<B.Rewards>(reader(c), 'referral'); return B.rewardsDoc(r, r.code ? `${env.appUrl}/r/${r.code}` : 'The link is made when the client opens this page.'); });
clientPage('/notifications', async (c) => notifyDoc(await readClient<NotifyPrefs>(reader(c), 'notify')));
clientPage('/profile', async (c) => { const [m, d] = await Promise.all([readClient<B.Me>(reader(c), 'me'), readClient<B.DeleteState>(reader(c), 'delete_state')]); return B.profileDoc(m, d); });
/** Starts a view from Clients or Investors: the app goes straight to the account. */
export const startView = (kind: Viewed['kind']) => async (c: Ctx): Promise<ActResult> => {
  const who = typeof c.body.id === 'string' && UUID.test(c.body.id) ? c.body.id : refuse('bad_request', 'Choose whose account to view.');
  const v = await mobileDoor<{ id: string }>(c.staff!, 'admin_do', 'view_as_start', { id: who, kind });
  return { to: `/admin/view-as/${v.id}` };
};
