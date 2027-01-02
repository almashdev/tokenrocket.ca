import { pageField } from '@almash/kit/track';
import 'server-only';
// The public website as mobile views (REQ-094). Every view reads what the page reads (site(), pageInfo, seo-pages, seo-grid, notes,
// careers, learn) and hands it to the pure builders in site-pages.ts and site-family.ts. The enquiry form's writes are here too.
import { rankItems } from '@almash/kit/search';
import { env } from '@/lib/env';
import { rpc } from '@/lib/db/repo';
import { site, setting } from '@/lib/site';
import { CENTRAL_CAREERS } from '@/features/careers/feed';
import { NOTES } from '@/features/notes/config';
import { GROUPS, searchItems } from '@/features/search/items';
import { learn } from '@/features/learn/server';
import { seoPage, seoSitemap, seoSpokes } from '@/server/seo-pages';
import { openRoles } from '@/server/careers';
import { publishedNote, publishedNotes } from '@/server/notes';
import { kickEmail } from '@/server/email-pipeline';
import { LETTERS, REASONS, coinBySlug, coinsByLetter, findCoins, allCoins } from '@/lib/seo-grid/crypto';
import { countries, placeBySlug } from '@/lib/seo-grid/places';
import { chainLabel, placeHub } from '@/lib/seo-grid/hub';
import { playbookBySlug } from '@/features/playbooks';
import { parseMods } from '@/lib/seo-grid/grid';
import type { Family, SeoPage } from '@/features/seo-pages/types';
import { TOOLS, planOf } from '@/features/tools/plan';
import { refuse, view, type Ctx } from './index';
import { POW_S, newQuestion, rightAnswer } from './bot-check-logic';
import { toolActions, toolDoc, toolsDoc } from './site-tools';
import type { Legal } from '@/lib/site-types';
import { workPages } from '@/lib/pages';
import { handleOf, photoUrl } from '@/lib/team';
import { publicCase } from '../case-studies';
import { publicPage } from '../personal-page';
import { aboutDoc, cancelDoc, careersDoc, casesDoc, caseStudyDoc, reviewsDoc, contactDoc, cryptoIndexDoc, faqDoc, guideDoc, homeDoc, howDoc, legalDoc, letterDoc, moreDoc, noteDoc, notesDoc, personDoc, placeDoc, placesDoc, playbookDoc, playbooksDoc, searchDoc, serviceDoc, servicesDoc, FORM_SERVICE_PREFIX } from './site-pages';
import { coinDoc, compareDoc, compareIndexDoc, compareNeeds, seoDoc } from './site-family';
import { priceFrom } from '../../features/site/costs';
import { unsentFromApp } from '@/server/unsent';

const pub = (route: string, get: (c: Ctx) => ReturnType<Parameters<typeof view>[0]['get']>, acts?: Parameters<typeof view>[0]['acts']) => view({ route, auth: 'public', get, acts });
const q = (c: Ctx) => (c.query.get('q') ?? '').slice(0, 80);
const rest = (c: Ctx): string[] => (par(c, 'rest') ? par(c, 'rest').split('/').filter(Boolean) : []);
const par = (c: Ctx, k: string): string => c.params[k] ?? '';
const gone = (): never => refuse('not_found', 'That page does not exist.', 404);

pub('/', async () => homeDoc(await site()));
pub('/services', async () => servicesDoc(await site()));
pub('/services/:slug', async (c) => {
  const s = await site(), v = s.services.find((x) => x.slug === par(c, 'slug'));
  if (!v) return gone();
  return serviceDoc(s, v, await seoSpokes(v.slug).catch(() => []));
});
pub('/about', async () => aboutDoc(await site()));
pub('/p/:handle', async (c) => { const h = handleOf(par(c, 'handle')), [s, d] = await Promise.all([site(), h ? publicPage(h) : null]); return d ? personDoc(s, d, d.photo_key ? env.appUrl + photoUrl(d.handle, d.photo_key) : null) : gone(); });
pub('/faq', async () => faqDoc(await site()));
pub('/how-we-work', async () => howDoc((await site()).services));
const legal = async (code: Legal['code']) => { const s = await site(); return legalDoc(s.legal.find((l) => l.code === code), s); };
pub('/privacy', async () => (await legal('privacy')) ?? gone());
pub('/terms', async () => (await legal('terms')) ?? gone());
pub('/cancellation-policy', async () => cancelDoc(setting(await site(), 'billing.cancel_refund_pct')));
pub('/careers', async () => { const r = await openRoles(); return careersDoc(r.roles, r.reachable, CENTRAL_CAREERS); });
pub('/more', async () => moreDoc(workPages(await site()).filter((p) => !p.path.startsWith('/case-studies/')).map((p) => [p.label, p.path])));
pub('/case-studies', async () => casesDoc(await site()) ?? gone());
pub('/case-studies/:slug', async (c) => { const x = await publicCase(par(c, 'slug')); return x ? caseStudyDoc(x) : gone(); });
pub('/reviews', async () => reviewsDoc(await site()) ?? gone());
pub('/guide', async (c) => { const g = await learn.publicGuide('client').catch(() => null); return g ? guideDoc(g, c.query.get('s') ?? '') : gone(); });
pub('/notes', async (c) => notesDoc(await publishedNotes(), NOTES.personas, q(c), (await site()).services));
pub('/notes/:slug', async (c) => { const p = await publishedNote(par(c, 'slug')); return p ? noteDoc(p, NOTES.personas, (await site()).services) : gone(); });
pub('/playbooks', async (c) => playbooksDoc(q(c), (await site()).services));
pub('/playbooks/:slug', async (c) => { const p = playbookBySlug(par(c, 'slug')); return p ? playbookDoc(p, await site()) : gone(); });
pub('/search', async (c) => { const s = await site(), term = q(c); return searchDoc(term, term ? rankItems(searchItems(s), term, 20) : [], GROUPS); });

// ---- the free planning tools (REQ-029): the same rules as /tools on the website -------------------------------------------------
pub('/tools', async () => toolsDoc((await site()).services));
for (const { slug } of TOOLS) pub(`/tools/${slug}`, async (c) => toolDoc(slug, c.query, (await site()).services), toolActions(slug, env.appUrl));

// ---- the programmatic families ----------------------------------------------------------------------------------------------
const passing = async (): Promise<string[]> => (await seoSitemap().catch(() => [])).map((r) => r.path);
async function seoView(family: Family, c: Ctx, service: string, chain: string) {
  const mods = parseMods(rest(c));
  if (!mods) return gone();
  const d = await seoPage(family, service, chain);
  if (!d) return gone();
  if ('redirect' in d) return gone();
  return seoDoc(d, mods, family === 'tr1' ? await passing() : [], (await site()).services) ?? gone();
}
pub('/services/:slug/:chain/*', (c) => seoView('tr1', c, par(c, 'slug'), par(c, 'chain')));
pub('/cost/:service/:chain/*', (c) => seoView('tr4', c, par(c, 'service'), par(c, 'chain')));
pub('/compare', async () => compareIndexDoc((await site()).services, await passing()));
pub('/compare/*', async (c) => {
  const slug = rest(c), needs = compareNeeds(slug);
  if (!needs) return gone();
  const sides = await Promise.all(needs.map(async (n): Promise<SeoPage | null> => { const d = await seoPage('tr1', n.service, n.chain); return d && !('redirect' in d) ? d : null; }));
  return compareDoc(slug, sides, (await site()).services) ?? gone();
});
pub('/crypto', async (c) => {
  const MAJOR = ['bitcoin', 'ethereum', 'solana', 'binancecoin', 'ripple', 'cardano', 'dogecoin', 'tron', 'polkadot', 'litecoin', 'stellar', 'near'];
  const t = q(c).toLowerCase(), all = allCoins(), found = findCoins(t);
  return cryptoIndexDoc({ reasons: REASONS.length, total: all.length, major: MAJOR.map((s) => coinBySlug(s)).filter((x): x is NonNullable<typeof x> => !!x), letters: LETTERS, q: t, found, services: (await site()).services });
});
pub('/crypto-list/:letter', async (c) => { if (!LETTERS.includes(par(c, 'letter'))) return gone(); return letterDoc(par(c, 'letter'), [...coinsByLetter(par(c, 'letter'))], (await site()).services, q(c), Number.parseInt(c.query.get('from') ?? '0', 10) || 0); });
pub('/crypto/:coin/*', async (c) => {
  const s = await site(), pass = await passing();
  return coinDoc(par(c, 'coin'), rest(c), { services: s.services.map((v) => ({ slug: v.slug, title: v.title })), passing: pass, chainOptions: (s.settings['form.chains'] as string[] | undefined) ?? [], prices: s.services.flatMap((v) => { const from = priceFrom(s, v.slug); return from ? [{ slug: v.slug, from }] : []; }) }) ?? gone();
});
pub('/in', async (c) => placesDoc(countries().map((p) => ({ slug: p.slug, name: p.name })), q(c), (await site()).services));
pub('/in/:place', async (c) => {
  const row = placeBySlug(par(c, 'place'));
  if (!row) return gone();
  const s = await site();
  return placeDoc(placeHub(row, s.services, await passing(), chainLabel), s.services.flatMap((v): Array<[string, string]> => { const from = priceFrom(s, v.slug); return from ? [[v.title, from]] : []; }));
});

// ---- the enquiry form: contact, and the home page's own copy -----------------------------------------------------------------
// The website checks a person with Turnstile, which needs a web page. The app's path is a public POST (no token) protected by its
// own bot check (bot-check-logic.ts: a small piece of work the phone does for each form, good once), the dispatcher's per-address
// limit, app.rate_check per install (5 an hour, a random id the app keeps in its Keychain or Keystore), and capture_enquiry's own
// per-address limit (10 an hour, the same key as the website uses).
const FIELDS = ['name', 'email', 'project_name', 'stage', 'budget_band', 'timeline', 'launch_date', 'chain', 'message', 'telegram', 'heard_from'] as const;
const INSTALL = /^[0-9a-f-]{36}$/;
const country = (c: Ctx): string | null => (c as Ctx & { country?: string | null }).country ?? null;
function enquiryParams(b: Record<string, unknown>): Record<string, unknown> {
  const p: Record<string, unknown> = {};
  for (const k of FIELDS) if (typeof b[k] === 'string') p[k] = (b[k] as string).slice(0, 4000);
  p.services = Object.keys(b).filter((k) => k.startsWith(FORM_SERVICE_PREFIX) && b[k] === true).map((k) => k.slice(FORM_SERVICE_PREFIX.length)).slice(0, 12);
  const plan = planOf({ tool: b.plan_tool, query: b.plan_query });
  if (plan) p.plan = plan;
  if (typeof b.service_slug === 'string') p.service_slug = b.service_slug.slice(0, 80);
  return p;
}
async function gate(c: Ctx, what: string, max: number): Promise<void> {
  const install = typeof c.body.install === 'string' && INSTALL.test(c.body.install) ? c.body.install : '';
  if (!install) refuse('bad_request', 'Close the app and open it again, then try once more.', 400);
  const used = rightAnswer(c.body.question, c.body.answer, env.sessionSecret);
  const human = !!used && await rpc<boolean>('sso_jti_remember', { p_jti: `pow:${used}`, p_expires: new Date(Date.now() + (POW_S + 60) * 1000).toISOString() });
  if (!human) refuse('refused', 'The safety check did not finish. Your answers are still here: try again.', 422);
  const ok = await rpc<boolean>('rate_check', { p_key: `${what}:${install}`, p_max: max, p_window: '1 hour' }).catch(() => false);
  if (!ok) refuse('rate', 'Too many tries from this phone. Try again in an hour, or write to us on Telegram.', 429);
}
pub('/contact', async (c) => {
  const s = await site(), t = c.query.get('continue') ?? '';
  const draft = /^[0-9a-f]{64}$/.test(t) ? await rpc<Record<string, unknown> | null>('draft_read', { p_token: t }).catch(() => null) : null;
  const who = handleOf(c.query.get('page'));
  return contactDoc(s, { draft, page: who ? await publicPage(who) : null, token: !!t, plan: planOf({ tool: c.query.get('plan'), query: c.query.get('inputs') }), service: c.query.get('service') ?? undefined, chain: c.query.get('chain') ?? undefined });
}, {
  // the bot check's question for one form; the app answers it with the send or the save
  check: async () => (env.sessionSecret ? { reload: false, ...newQuestion(env.sessionSecret) } : refuse('refused', 'The form is not ready on this server yet.', 503)),
  // a contact typed and not sent yet, "it was sent", "forget it" (the site's /api/lead/typed): no bot check, nothing is ever sent to anyone
  typed: async (c) => { await unsentFromApp(c.body); return { reload: false }; },
  send: async (c) => {
    await gate(c, 'enq', 5);
    const form = c.body.form === 'home' || c.body.form === 'service' ? c.body.form : 'contact';
    const p = { ...enquiryParams(c.body), form, path: pageField(c.body.path, 200) ?? '/contact', referrer: 'tokenrocket-app', consent_marketing: c.body.consent === true };
    const page = handleOf(c.body.page);   // the form of a personal page: the enquiry is that person's
    const r = await rpc<{ ok: boolean; code?: string; message?: string; number?: string; duplicate?: boolean }>(page ? 'page_lead' : 'capture_enquiry', { p: page ? { ...p, page } : p, p_rate_key: c.ip, p_country: country(c) });
    if (!r.ok) return refuse(r.code === 'rate' ? 'rate' : 'refused', r.message ?? 'We could not save your enquiry just now. Your answers are still here: try again.', r.code === 'rate' ? 429 : 422);
    if (!r.duplicate) await kickEmail();
    return { message: `Sent! We'll be in touch. ${r.number && r.number !== 'TR-0' ? `Your reference is ${r.number}. ` : ''}We have emailed you a confirmation with a link to view your request.`, reload: false };
  },
  save: async (c) => {
    await gate(c, 'draft', 6);
    const r = await rpc<{ ok: boolean; code?: string; message?: string }>('draft_save', { p: { ...enquiryParams(c.body) }, p_rate_key: c.ip, p_country: country(c) });
    if (!r.ok) return refuse(r.code === 'rate' ? 'rate' : 'refused', r.message ?? 'We could not save your answers. They are still here: try again.', r.code === 'rate' ? 429 : 422);
    await kickEmail();
    return { message: 'Saved. We emailed you a link to pick this up again.', reload: false };
  }
});
