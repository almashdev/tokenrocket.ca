import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fixtureFacts } from './integrations/chain-feed/fake.ts';
import type { SeoPage } from './features/seo-pages/types.ts';
import type { Block, ViewDoc } from '@almash/kit/native-app/view';
import { htmlBlocks, mdBlocks, plain } from './server/mobile-views/site-text.ts';
import { HOW_FAQ, HOW_STEPS, PROCESS, REPORTED, aboutDoc, cancelDoc, careersDoc, contactDoc, cryptoIndexDoc, enquiryForm, faqDoc, guideDoc, homeDoc, howDoc, legalDoc, letterDoc, moreDoc, personDoc, noteDoc, notesDoc, placeDoc, placesDoc, searchDoc, serviceDoc, servicesDoc, vizBlocks } from './server/mobile-views/site-pages.ts';
import { toolActions, toolDoc, toolQuery, toolsDoc } from './server/mobile-views/site-tools.ts';
import { EXAMPLE } from './features/tools/unlock.ts';
import { planFrom } from './features/tools/plan.ts';
import { coinDoc, compareDoc, compareNeeds, seoDoc } from './server/mobile-views/site-family.ts';
import type { SiteData } from './lib/site-types.ts';

const S: SiteData = {
  settings: { 'brand.telegram_handle': '@tokenrocket_x', 'contact.reply_promise': 'within one business day', 'contact.desk_email': 'desk@example.test', 'compliance.form_note': 'We use your details only to reply.',
    'form.stages': [{ id: 'idea', label: 'Idea' }, { id: 'live', label: 'Live' }], 'form.budget_bands': [{ id: '10k', label: '10k to 25k' }], 'form.chains': ['Solana', 'Base'], 'form.heard_from': ['Search'], 'billing.cancel_refund_pct': '80' },
  services: [{ slug: 'community-growth', title: 'Community Growth', summary: 'Grow it.', outcome: 'More members.', icon: 'users', intro: 'Intro text.', includes: ['Rules', 'Moderation'], steps: [{ title: 'Discover', text: 'Look.' }], faq: [{ q: 'Q1?', a: 'A1.' }], seo_title: 'Community Growth', seo_description: 'Grow a community for a crypto project.', sort: 1, updated_at: '2026-11-01T00:00:00Z' },
    { slug: 'token-launch-strategy', title: 'Token Launch Strategy', summary: 'Launch it.', outcome: 'A plan.', icon: 'rocket', intro: 'x', includes: [], steps: [], faq: [], seo_title: 'Token Launch', seo_description: 'Launch plan.', sort: 2, updated_at: '2026-11-01T00:00:00Z' }],
  stats: [{ code: 'a', value: 1500, suffix: '+', label: 'Members' }, { code: 'b', value: 12, suffix: '', label: 'Launches' }], legal: [{ code: 'privacy', title: 'Privacy Policy', published_at: '2026-11-30T15:00:00Z', body: '# Privacy\n\nWe keep **little**.\n\n## What we collect\n\n- Your name\n- Your email\n\nSee [the policy](https://x.test).' }], redirects: [], content_at: '2026-11-01T00:00:00Z'
};
const tos = (bs: Block[]): string[] => bs.flatMap((b): string[] => b.t === 'button' || b.t === 'card' ? [b.to ?? ''] : b.t === 'list' ? b.items.map((i) => i.to ?? '') : b.t === 'chips' ? b.items.map((i) => i.to) : []).concat(bs.flatMap((b) => (b.t === 'card' ? tos(b.blocks) : [])));
/** Every document: a title or none, no em dash, every link is an in-app path, https or mailto, no empty text. */
function sound(d: ViewDoc, name: string) {
  const json = JSON.stringify(d);
  assert.ok(!json.includes(String.fromCharCode(8212)), `${name}: em dash`);
  for (const to of tos(d.blocks)) if (to) assert.match(to, /^(\/[^/]|\/$|https:\/\/|mailto:)/, `${name}: link ${to}`);
  assert.ok(d.blocks.length > 0, name);
  assert.ok(d.pull && d.pull.some((p) => p.to === '/contact') && d.pull.some((p) => p.to === '/chat'), `${name}: pull tray`);
}
const secs = (d: ViewDoc) => d.blocks.filter((b) => b.t === 'badges').length;

test('markdown and html become blocks', () => {
  const b = mdBlocks(S.legal[0]!.body, { dropH1: true });
  assert.deepEqual(b.map((x) => x.t), ['p', 'h2', 'bullets', 'p']);
  assert.equal((b[0] as { text: string }).text, 'We keep little.');
  assert.equal((b[3] as { text: string }).text, 'See the policy.');
  assert.deepEqual(htmlBlocks('<h2>Hi &amp; bye</h2><p>One <b>two</b></p><ul><li>a</li><li>b</li></ul>').map((x) => x.t), ['h2', 'p', 'bullets']);
  const steps = htmlBlocks('<ol class="gd-ol" start="3"><li><span class="gd-n" aria-hidden="true">3</span><div class="gd-t">Sign in with <b>Google</b>.</div></li><li><b>4</b><span>New</span><em>The enquiry</em></li></ol><aside class="gd-box"><span class="gd-lbl">Tip</span><div>Wait.</div></aside><table><thead><tr><th>Who</th><th>Does</th></tr></thead><tbody><tr><td>Sales</td><td>Replies</td></tr></tbody></table>');
  assert.deepEqual(steps.slice(0, 3), [{ t: 'p', text: '3. Sign in with Google.' }, { t: 'p', text: '4. New: The enquiry' }, { t: 'note', tone: 'accent', text: 'Tip: Wait.' }]);
  assert.deepEqual(steps[3], { t: 'card', blocks: [{ t: 'h3', text: 'Sales' }, { t: 'p', text: 'Does: Replies' }] });
  assert.equal(plain('a&nbsp;<br>b &#39;c&#39;'), "a b 'c'");
});

test('the home page has the website sections in order and ends with the enquiry form', () => {
  const d = homeDoc(S);
  sound(d, 'home');
  assert.equal(secs(d), 6, 'hero, services, process, results, about, contact');
  const tags = d.blocks.filter((b): b is Extract<Block, { t: 'badges' }> => b.t === 'badges').map((b) => b.items[0]!.text);
  assert.deepEqual(tags, ['Web3 Marketing Agency', 'Services', 'How It Works', 'Results', 'About', 'Contact']);
  assert.equal(d.blocks.filter((b) => b.t === 'card').length, 2);
  assert.ok(d.blocks.some((b) => b.t === 'stats' && b.items[0]!.value === '2k+'), 'count formatted like the site (1500 -> 2k)');
  assert.equal(d.blocks.find((b) => b.t === 'form')?.t, 'form');
  assert.ok(d.blocks.some((b) => b.t === 'button' && b.to === 'https://t.me/tokenrocket_x'));
  const empty = homeDoc({ ...S, stats: [] });
  assert.ok(empty.blocks.some((b) => b.t === 'list' && b.items.length === REPORTED.length), 'no stats: the three reported lines');
});

test('the home copy is the website copy', () => {
  const read = (f: string) => readFileSync(new URL(`./features/site/sections/${f}`, import.meta.url), 'utf8').replace(/\{"'"\}/g, "'").replace(/\s+/g, ' ');
  const j = JSON.stringify(homeDoc(S));
  const hero = read('hero-section.tsx'), about = read('about-section.tsx'), process = read('process-section.tsx'), results = read('results-section.tsx');
  for (const t of ['Web3 Marketing Agency', 'Start a Project', 'Explore Services']) assert.ok(hero.includes(t) && j.includes(t), t);
  assert.ok(hero.includes('Marketing, community growth, and launch strategy for Web3 projects.') && j.includes('Marketing, community growth, and launch strategy for Web3 projects. No fluff. No guesswork.'));
  for (const p of PROCESS) assert.ok(process.includes(p.title) && process.includes(p.text), p.title);
  for (const r of REPORTED) assert.ok(results.includes(r), r);
  for (const m of j.match(/TokenRocket was founded[^"]*|We know what works[^"]*|Whether you're launching[^"]*/g) ?? []) assert.ok(about.replace(/\s+/g, ' ').includes(m.replace(/ +/g, ' ').slice(0, 60)), m.slice(0, 40));
  const how = readFileSync(new URL('./app/(site)/how-we-work/page.tsx', import.meta.url), 'utf8');
  for (const [t, d] of [...HOW_STEPS, ...HOW_FAQ]) assert.ok(how.includes(t) && how.includes(d), t);
  assert.equal(howDoc(S.services).blocks.filter((b) => b.t === 'steps')[0] && (howDoc(S.services).blocks.find((b) => b.t === 'steps') as { items: unknown[] }).items.length, 7);
});

test('the enquiry form has the same fields and the same required ones as the website form', () => {
  const f = enquiryForm(S, { name: 'Ann', services: ['community-growth'] });
  const ids = f.fields.map((x) => x.id);
  assert.deepEqual(ids, ['name', 'email', 'project_name', 'stage', 'budget_band', 'chain', 'launch_date', 'timeline', 'svc:community-growth', 'svc:token-launch-strategy', 'telegram', 'heard_from', 'message', 'consent']);
  assert.deepEqual(f.fields.filter((x) => 'required' in x && x.required).map((x) => x.id), ['name', 'email', 'project_name', 'stage', 'budget_band']);
  assert.equal((f.fields[0] as { value?: string }).value, 'Ann');
  assert.equal((f.fields.find((x) => x.id === 'svc:community-growth') as { value?: boolean }).value, true);
  assert.equal((f.fields.find((x) => x.id === 'svc:token-launch-strategy') as { value?: boolean }).value, false);
  const web = readFileSync(new URL('./features/site/enquiry-form.tsx', import.meta.url), 'utf8');
  for (const label of ['Project Name', 'Project Stage', 'Budget Range', 'Chain (optional)', 'Launch date (optional)', 'Telegram handle (optional)', 'How did you hear about us? (optional)', 'Message', 'Start a Project']) assert.ok(web.includes(label) && JSON.stringify(f).includes(label), label);
  assert.equal(f.submit.act, 'send');
});

test('contact: intro, links, form, a saved draft, an expired link', () => {
  const d = contactDoc(S, { draft: { name: 'Bo', service_slug: 'community-growth' }, token: true });
  sound(d, 'contact');
  assert.ok(d.blocks.some((b) => b.t === 'note' && b.tone === 'ok'));
  assert.ok(d.blocks.some((b) => b.t === 'p' && b.text.includes('within one business day')));
  assert.ok(d.blocks.some((b) => b.t === 'button' && b.to === 'mailto:desk@example.test'));
  const form = d.blocks.find((b) => b.t === 'form') as Extract<Block, { t: 'form' }>;
  assert.equal((form.fields.find((x) => x.id === 'name') as { value?: string }).value, 'Bo');
  assert.equal((form.fields.find((x) => x.id === 'svc:community-growth') as { value?: boolean }).value, true);
  assert.ok(contactDoc(S, { draft: null, token: true }).blocks.some((b) => b.t === 'note' && b.tone === 'warn'));
  assert.equal((contactDoc(S, { draft: null, token: false, service: 'token-launch-strategy' }).blocks.find((b) => b.t === 'form') as Extract<Block, { t: 'form' }>).fields.find((x) => x.id === 'svc:token-launch-strategy')?.kind, 'switch');
});

test('a personal page, and the contact form that reaches that person', () => {
  const who = { handle: 'jordan-lee', kind: 'staff' as const, name: 'Jordan Lee', headline: 'Launch plans', bio: 'Ten launches.', photo_key: null, items: ['community-growth'], badge: true, domain: null, updated_at: '2026-12-24T00:00:00Z' };
  const d = personDoc(S, who, null); sound(d, 'person');
  assert.ok(tos(d.blocks).includes('/contact?page=jordan-lee') && tos(d.blocks).includes('/services/community-growth'));
  const f = contactDoc(S, { draft: null, token: false, page: who }).blocks.find((b) => b.t === 'form') as Extract<Block, { t: 'form' }>;
  assert.equal(f.submit.params?.page, 'jordan-lee');
  assert.ok(!JSON.stringify(aboutDoc(S)).includes('Meet the team'));
  const about = aboutDoc({ ...S, team: [{ handle: 'jordan-lee', name: 'Jordan Lee', headline: null, photo: null, updated_at: '2026-12-24T00:00:00Z' }] }); sound(about, 'about with a team');
  assert.ok(tos(about.blocks).includes('/p/jordan-lee'));
});
test('service pages, lists, plain pages', () => {
  const list = servicesDoc(S); sound(list, 'services');
  assert.equal(list.blocks.filter((b) => b.t === 'card').length, 2);
  const one = serviceDoc(S, S.services[0]!, [{ path: '/services/community-growth/solana', label: 'Solana' }]); sound(one, 'service');
  assert.equal(one.title, 'Community Growth');
  assert.ok(one.blocks.some((b) => b.t === 'faq') && one.blocks.some((b) => b.t === 'chips'));
  assert.ok(JSON.stringify(one).includes('/contact?service=community-growth'));
  for (const [n, d] of [['about', aboutDoc(S)], ['faq', faqDoc(S)], ['how', howDoc(S.services)], ['cancel', cancelDoc('80')], ['more', moreDoc()]] as const) sound(d, n);
  assert.ok(faqDoc(S).blocks.filter((b) => b.t === 'faq').length >= 2);
  assert.ok(JSON.stringify(cancelDoc('')).includes('80 percent'));
  assert.ok(JSON.stringify(moreDoc()).includes('/account/sign-in'));
});

test('legal, careers, notes, guide, search', () => {
  const l = legalDoc(S.legal[0], S); assert.ok(l); sound(l, 'privacy'); assert.ok(JSON.stringify(l).includes('November 30, 2026'));
  assert.equal(legalDoc(undefined, S), null);
  const c = careersDoc([], true, 'https://almash.ca/careers'); sound(c, 'careers'); assert.ok(JSON.stringify(c).includes('No open roles right now'));
  const r = careersDoc([{ id: 'a', title: 'Writer', location: 'Remote', type: 'Full time', summary: 'Write.', applyUrl: 'https://almash.ca/apply/a' }], true, 'x'); assert.ok(JSON.stringify(r).includes('Apply for Writer'));
  const posts = [{ slug: 'a-note', title: 'A note', description: 'About notes.', bodyMd: '# A note\n\nBody text.', personaId: 'desk', publishedAt: '2026-11-02T10:00:00Z' }];
  const pe = [{ id: 'desk', byline: 'TokenRocket, from the proposals desk' }];
  const n = notesDoc(posts, pe, '', S.services); sound(n, 'notes'); assert.equal(n.search, true);
  assert.equal((notesDoc(posts, pe, 'zzz', S.services).blocks[0] as Extract<Block, { t: 'list' }>).items.length, 0);
  assert.equal((notesDoc([], pe, '', S.services).blocks[1] as Extract<Block, { t: 'card' }>).blocks[0]!.t, 'h3');
  sound(noteDoc(posts[0]!, pe, S.services), 'note');
  const g = { title: 'Client guide', blurb: 'Steps.', sections: [{ slug: 'start', kind: 'start', title: 'Start here', blurb: 'First.', html: '<h2>Hi</h2><p>Text</p>' }] };
  sound(guideDoc(g, ''), 'guide'); assert.equal(guideDoc(g, 'start').title, 'Start here');
  const s = searchDoc('faq', [{ t: 'FAQ', s: 'Questions', h: '/faq', g: 'pages' }], { services: 'Services', pages: 'Pages' }); sound(s, 'search'); assert.equal(s.search, true);
  assert.ok(JSON.stringify(searchDoc('zzz', [], { pages: 'Pages' })).includes('Nothing matches'));
});

test('crypto index, letters, places', async () => {
  const { LETTERS, REASONS, coinBySlug, coinsByLetter, allCoins } = await import('./lib/seo-grid/crypto.ts');
  const { countries, placeBySlug } = await import('./lib/seo-grid/places.ts');
  const { chainLabel, placeHub } = await import('./lib/seo-grid/hub.ts');
  const major = ['bitcoin', 'ethereum'].map((s) => coinBySlug(s)!);
  const d = cryptoIndexDoc({ reasons: REASONS.length, total: allCoins().length, major, letters: LETTERS, q: '', found: [], services: S.services }); sound(d, 'crypto'); assert.equal(d.search, true);
  assert.ok(JSON.stringify(cryptoIndexDoc({ reasons: 1, total: 1, major, letters: LETTERS, q: 'zzz', found: [], services: S.services })).includes('No coin matches'));
  const lt = letterDoc('b', [...coinsByLetter('b')], S.services, ''); sound(lt, 'letter'); {
    const rows = (d: ViewDoc) => (d.blocks[2] as Extract<Block, { t: 'list' }>).items, next = letterDoc('b', [...coinsByLetter('b')], S.services, '', 100);
    assert.equal(rows(lt).length, 100); assert.ok(rows(next).length > 0 && rows(next)[0]!.id !== rows(lt)[0]!.id); assert.ok(JSON.stringify(lt).includes('from=100'));
  }
  const pl = placesDoc(countries().map((p) => ({ slug: p.slug, name: p.name })), '', S.services); sound(pl, 'places'); assert.ok(JSON.stringify(pl).includes('/in/canada'));
  const row = placeBySlug('canada-ontario-toronto')!;
  const hub = placeDoc(placeHub(row, [{ slug: 'community-growth', title: 'Community Growth' }], ['/services/community-growth/solana'], chainLabel)); sound(hub, 'place');
  assert.ok(hub.title.includes('Toronto') && JSON.stringify(hub).includes('/services/community-growth/solana/in/canada-ontario-toronto'));
});

const fake = (family: 'tr1' | 'tr4', service: string, chain: string, name: string): SeoPage => ({ family, path: family === 'tr1' ? `/services/${service}/${chain}` : `/cost/${service}/${chain}`, lastmod: null, score: { facts: 11, fresh: true, priced: true, reasons: [] },
  service: { slug: service, title: service === 'community-growth' ? 'Community Growth' : 'Token Launch Strategy', summary: 'Grow it.', outcome: 'More.', includes: ['Rules'], steps: [{ title: 'Discover', text: 'Look.' }] },
  chain: { slug: chain, name, vm: 'EVM', token_standard: 'ERC-20', explorers: ['Etherscan'], wallets: ['MetaMask'], delivered_count: null },
  facts: fixtureFacts(chain, '2026-11-13').facts as SeoPage['facts'], price: { from_cents: 900000, currency: 'USD', weeks_min: 3, weeks_max: 8, updated_at: '2026-11-13T00:00:00Z' }, also_searched: [], related: [{ path: '/services/token-launch-strategy/base', label: 'Token launch on Base' }] });
test('service on a chain, cost on a chain, with and without variants', () => {
  const NO = { stage: null, use: null, place: null };
  const a = seoDoc(fake('tr1', 'community-growth', 'base', 'Base'), NO, ['/services/community-growth/base', '/services/community-growth/solana']); assert.ok(a); sound(a, 'tr1');
  assert.equal(a.title, 'Community Growth on Base');
  assert.ok(JSON.stringify(a).includes('Median transaction fee') && JSON.stringify(a).includes('/contact?service=community-growth&chain=Base'));
  const c = seoDoc(fake('tr4', 'community-growth', 'base', 'Base'), NO, []); assert.ok(c); assert.ok(c.title.startsWith('Cost of community growth on Base'));
  const v = seoDoc(fake('tr1', 'community-growth', 'base', 'Base'), { stage: 'live', use: null, place: 'canada' }, []); assert.ok(v); sound(v, 'variant');
  assert.ok(v.title.includes('Canada') && v.path === '/services/community-growth/base/stage/live/in/canada');
  assert.equal(seoDoc(fake('tr1', 'community-growth', 'base', 'Base'), { stage: null, use: null, place: 'nowhere-land' }, []), null);
  assert.ok(!JSON.stringify(a).match(/guarantee/i));
});
test('comparisons', () => {
  assert.equal(compareNeeds(['nope']), null);
  assert.deepEqual(compareNeeds(['chains', 'base-vs-solana', 'community-growth']), [{ service: 'community-growth', chain: 'base' }, { service: 'community-growth', chain: 'solana' }]);
  const sides = [fake('tr1', 'community-growth', 'base', 'Base'), fake('tr1', 'community-growth', 'solana', 'Solana')];
  const d = compareDoc(['chains', 'base-vs-solana', 'community-growth'], sides); assert.ok(d); sound(d, 'compare');
  assert.ok(JSON.stringify(d).includes('Base') && JSON.stringify(d).includes('Solana'));
  assert.equal(compareDoc(['chains', 'base-vs-solana', 'community-growth'], [sides[0]!, null]), null);
  assert.equal(compareDoc(['chains', 'solana-vs-base', 'community-growth'], sides), null, 'a pair out of order is a 404 like the site');
  const ih = compareDoc(['in-house-vs-agency', 'community-growth', 'base'], [sides[0]!]); assert.ok(ih); sound(ih, 'in-house');
});
test('coin pages: coin, reason, feature, place, and a wrong address', () => {
  const ctx = { services: S.services.map((v) => ({ slug: v.slug, title: v.title })), passing: ['/services/community-growth/base'], chainOptions: ['Base'] };
  const d = coinDoc('bitcoin', [], ctx); assert.ok(d); sound(d, 'coin'); assert.ok(d.title.includes('Bitcoin'));
  const r = coinDoc('ethereum', ['grow-a-telegram-group'], ctx); assert.ok(r); sound(r, 'coin reason'); assert.ok(JSON.stringify(r).includes('Request a proposal'));
  const p = coinDoc('bitcoin', ['grow-a-telegram-group', 'in', 'canada'], ctx); assert.ok(p); sound(p, 'coin place');
  assert.equal(coinDoc('bitcoin', ['nope'], ctx), null);
  assert.equal(coinDoc('not-a-coin-xyz', [], ctx), null);
});
test('vizBlocks: tables become rows, tiles stand in when there is no table, links become a list', () => {
  const b = vizBlocks([{ id: 'a', heading: 'H', paras: ['p1'], table: { head: ['Fact', 'Value', 'Source'], rows: [['Fee', '$1', 'Src']] }, stats: [{ value: '$1', label: 'Fee' }] }, { id: 'b', heading: '', paras: [], stats: [{ value: '1', label: 'x' }], links: [{ href: '/a', label: 'A' }] }]);
  assert.deepEqual(b.map((x) => x.t), ['h2', 'p', 'kv', 'stats', 'list']);
  assert.deepEqual((b[2] as Extract<Block, { t: 'kv' }>).rows, [['Fee', '$1 · Src']]);
});
test('planning tools: the hub, each form, a result with its send button, and what a form answers', async () => {
  sound(toolsDoc(S.services), 'tools');
  const none = new URLSearchParams();
  for (const t of ['launch-readiness', 'launch-timeline', 'unlock-schedule'] as const) { const d = toolDoc(t, none, S.services); sound(d, t); assert.equal(d.blocks.filter((b) => b.t === 'form').length, 1); assert.ok(!JSON.stringify(d).includes('Send this plan')); }
  const u = toolDoc('unlock-schedule', new URLSearchParams(EXAMPLE), S.services); sound(u, 'unlock'); assert.ok(u.blocks.some((b) => b.t === 'bars') && u.blocks.some((b) => b.t === 'table') && JSON.stringify(u).includes('/contact?plan=unlock-schedule'));
  assert.ok(JSON.stringify(toolDoc('unlock-schedule', new URLSearchParams('supply=10&p1=50'), S.services)).includes('must add up to 100'));
  assert.equal(toolQuery({ date: '2027-06-30', 'scope:audit': true, 'scope:legal': false, install: 'x', path: '/x', n1: 'A B', p1: 40 }), 'date=2027-06-30&scope=audit&n1=A+B&p1=40');
  const acts = toolActions('unlock-schedule', 'https://x.test');
  assert.equal((await acts.check!({ body: { supply: '10' } })).to, '/tools/unlock-schedule?supply=10');
  assert.ok((await acts.file!({ body: { query: EXAMPLE } })).file!.url.startsWith('https://x.test/tools/unlock-schedule/csv?supply='));
  const plan = planFrom('unlock-schedule', EXAMPLE)!, c = contactDoc(S, { draft: null, token: false, plan }); sound(c, 'contact with a plan');
  assert.deepEqual((c.blocks.find((b) => b.t === 'form') as Extract<Block, { t: 'form' }>).submit.params, { plan_tool: 'unlock-schedule', plan_query: plan.query });
});

test('the playbooks: the library lists every one, and each opens with its facts, its text and its sources', async () => {
  const { playbookDoc, playbooksDoc } = await import('./server/mobile-views/site-pages.ts');
  const { PLAYBOOKS } = await import('./features/playbooks/index.ts');
  const all = playbooksDoc('', S.services); sound(all, 'playbooks'); for (const p of PLAYBOOKS) assert.ok(JSON.stringify(all).includes(`/playbooks/${p.slug}`), p.slug);
  assert.ok(JSON.stringify(playbooksDoc('airdrop', S.services)).includes('plan-an-airdrop') && JSON.stringify(playbooksDoc('zzzz', S.services)).includes('No playbook matches'));
  for (const p of PLAYBOOKS) { const d = playbookDoc(p, S); sound(d, p.slug); const t = JSON.stringify(d); assert.ok(!/\[\[[a-z]/.test(t) && t.includes('Sources') && t.includes(p.faq[0]!.q.slice(0, 20)), p.slug); }
});

test('the cost answers use our own figures only, and the one outside figure has its source (REQ-040)', async () => {
  const { costFaq } = await import('./features/site/costs.ts');
  const plain = { ...S, settings: { ...S.settings, 'form.budget_bands': [{ id: 'a', label: '$10k - $25k' }] }, price_from: [] };
  const v = { slug: 'community-growth', title: 'Community Growth' };
  const none = costFaq(plain, v), set = costFaq({ ...plain, price_from: [{ slug: v.slug, cents: 450000 }] }, v);
  assert.ok(!JSON.stringify(none).includes('start from') && none[1]!.a.includes('$10k - $25k'), 'no price set: no price shown');
  assert.ok(set[0]!.a.includes('Packages start from US$4,500'));
  const kol = costFaq(plain, { slug: 'kol-influencer-distribution', title: 'KOL & Influencer Distribution' });
  assert.equal(kol.filter((x) => x.source).length, 1); assert.ok(kol[0]!.q.includes('KOL & influencer distribution'));
  for (const x of [...none, ...set, ...kol]) assert.ok(!/fixed price list|guarantee|[\u2013\u2014]/.test(x.a), x.q);
});
test('the compare front page and the service block come from the live service list (REQ-040)', async () => {
  const { compareIndexDoc } = await import('./server/mobile-views/site-family.ts');
  const { servicesHeading, servicesLine } = await import('./features/site/services.ts');
  const d = compareIndexDoc(S.services, ['/services/community-growth/base', '/services/community-growth/solana']); sound(d, 'compare index');
  const j = JSON.stringify(d); for (const x of ['/playbooks/zealy-vs-galxe', '/compare/chains/base-vs-solana/community-growth', '/compare/in-house-vs-agency/community-growth/base', ...S.services.map((v) => `/services/${v.slug}`)]) assert.ok(j.includes(x), x);
  assert.equal(servicesHeading(Array.from({ length: 6 }, (_, i) => ({ slug: String(i), title: 't' }))), 'All six services');
  assert.ok(servicesLine(S.services).startsWith('Two services'));
});

// REQ-012, REQ-043: a search page family never loses the list of every service.
test('every search page family on the website draws the whole service list', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
  const uses: Array<[RegExp, string[]]> = [
    [/<ServiceBar services=\{(s\.services|services)\} \/>/, ['app/(site)/crypto/page.tsx', 'app/(site)/crypto-list/[letter]/page.tsx', 'app/(site)/in/page.tsx', 'app/(site)/notes/page.tsx', 'app/(site)/notes/[slug]/page.tsx',
      'app/(site)/tools/page.tsx', 'app/(site)/how-we-work/page.tsx', 'features/tools/view.tsx', 'features/playbooks/view.tsx']],
    [/servicesSection\(s\.services\)/, ['features/seo-pages/view.tsx', 'features/seo-pages/compare-view.tsx', 'features/seo-pages/crypto-view.tsx', 'app/(site)/compare/page.tsx']],
    [/placeHub\(row, s\.services,/, ['app/(site)/in/[place]/page.tsx']]
  ];
  for (const [want, files] of uses) for (const f of files) assert.match(read(f), want, f);
  assert.equal(read('features/playbooks/view.tsx').match(/<ServiceBar /g)!.length, 2, 'the library and each playbook');
});
test('every search page family in the app lists every service', async () => {
  const { playbookDoc, playbooksDoc } = await import('./server/mobile-views/site-pages.ts');
  const { compareIndexDoc } = await import('./server/mobile-views/site-family.ts');
  const { PLAYBOOKS } = await import('./features/playbooks/index.ts');
  const { LETTERS, coinsByLetter, coinBySlug } = await import('./lib/seo-grid/crypto.ts');
  const { placeBySlug } = await import('./lib/seo-grid/places.ts');
  const { chainLabel, placeHub } = await import('./lib/seo-grid/hub.ts');
  const chains = ['/services/community-growth/base'], ctx = { services: S.services, passing: chains, chainOptions: [] };
  const sides = [fake('tr1', 'community-growth', 'base', 'Base'), fake('tr1', 'community-growth', 'solana', 'Solana')];
  const post = { slug: 'a', title: 'A note', description: 'd', bodyMd: 'Text.', personaId: 'x', publishedAt: null };
  const docs: Array<[string, ViewDoc]> = [
    ['service on chain', seoDoc(sides[0]!, { stage: null, use: null, place: null }, chains, S.services)!], ['comparison', compareDoc(['chains', 'base-vs-solana', 'community-growth'], sides, S.services)!], ['comparisons', compareIndexDoc(S.services, chains)],
    ['coin', coinDoc('bitcoin', [], ctx)!], ['coins', cryptoIndexDoc({ reasons: 1, total: 1, major: [coinBySlug('bitcoin')!], letters: LETTERS, q: '', found: [], services: S.services })], ['letter', letterDoc('b', [...coinsByLetter('b')], S.services, '')],
    ['places', placesDoc([], '', S.services)], ['place', placeDoc(placeHub(placeBySlug('canada')!, S.services, [], chainLabel))], ['place with a chain on', placeDoc(placeHub(placeBySlug('canada')!, S.services, chains, chainLabel))],
    ['playbooks', playbooksDoc('', S.services)], ['playbook', playbookDoc(PLAYBOOKS[0]!, S)], ['notes', notesDoc([post], [], '', S.services)], ['note', noteDoc(post, [], S.services)],
    ['tools', toolsDoc(S.services)], ['tool', toolDoc('unlock-schedule', new URLSearchParams(), S.services)], ['how we work', howDoc(S.services)], ['services', servicesDoc(S)], ['faq', faqDoc({ ...S, services: S.services.map((v) => ({ ...v, faq: [{ q: 'Q?', a: 'A.' }] })) })]
  ];
  for (const [name, d] of docs) for (const v of S.services) assert.ok(JSON.stringify(d).includes(`/services/${v.slug}`), `${name}: ${v.slug}`);
});
test('a price on file shows on the coin page of its service and on a place hub, and nowhere without one', async () => {
  const { placeBySlug } = await import('./lib/seo-grid/places.ts');
  const { chainLabel, placeHub } = await import('./lib/seo-grid/hub.ts');
  const ctx = { services: S.services, passing: [], chainOptions: [] }, prices = [{ slug: 'community-growth', from: 'US$4,500' }];
  const hub = placeHub(placeBySlug('canada')!, S.services, [], chainLabel);
  assert.ok(JSON.stringify(coinDoc('bitcoin', ['grow-a-telegram-group'], { ...ctx, prices })).includes('US$4,500'));
  assert.ok(!JSON.stringify(coinDoc('bitcoin', ['grow-a-telegram-group'], ctx)).includes('Packages start from'));
  assert.ok(JSON.stringify(placeDoc(hub, [['Community Growth', 'US$4,500']])).includes('US$4,500'));
  assert.ok(!JSON.stringify(placeDoc(hub)).includes('Packages start from'));
});
