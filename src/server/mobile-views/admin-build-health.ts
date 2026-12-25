// Admin pages as view documents (REQ-094), part 2: health, KPIs, bug reports, SEO and self-healing. Pure, see admin-build.ts.
// Chart data is a list block whose item ids start with bar:, spark: or part:. The app draws those as bars, sparklines and a
// split bar (src/screens/AdminChart.tsx); any other reader still sees a plain list.
import type { Block, ViewDoc } from '@almash/kit/native-app/view';
import { rewriteReasonText } from '@almash/kit/seo';
import { ago, HEALTH_WORDS, replyHealth, type ReplyChannelRow } from '@almash/kit/reply-watch/model';
import { CHANNEL_LABEL, pageName, type LensDevice } from '@almash/kit/lens/model';
import { act, flag, form, has, list, long, num, pct, pick, pos, stats, txt, when, type Health } from './admin-build.ts';

type Tone = 'ok' | 'warn' | 'bad' | 'accent';
export const bars = (title: string, items: Array<[string, number, Tone?, string?]>): Block => ({ t: 'list', title, items: items.map(([label, v, tone, detail], i) => ({ id: `bar:${i}`, title: label, trailing: String(v), detail, badge: tone ? { text: tone, tone } : undefined })) });
export const spark = (title: string, items: Array<[string, number]>): Block => ({ t: 'list', title, items: items.map(([label, v], i) => ({ id: `spark:${i}`, title: label, trailing: String(v) })) });
export const parts = (title: string, items: Array<[string, number, Tone]>): Block => ({ t: 'list', title, items: items.map(([label, v, tone], i) => ({ id: `part:${i}`, title: label, trailing: String(v), badge: { text: tone, tone } })) });

// ---------------------------------------------------------------- health
export function healthDoc(h: Health, marker: string): ViewDoc {
  const sev = (s: string) => s.replace('_', ' ');
  return { title: 'Site health', live: 60, path: '/admin/health', blocks: [
    stats([['Site schema / database schema', `${marker} / ${String(h.schema).padStart(4, '0')}`], ['Emails queued', h.outbox_queued + h.email_jobs_pending], ['Emails failed', h.outbox_failed, h.outbox_failed ? 'bad' : 'ok'], ['Search Console', h.gsc?.status === 'connected' ? 'Connected' : 'Not connected', h.gsc?.status === 'connected' ? 'ok' : 'warn']]),
    { t: 'button', label: 'See the email outbox', to: '/admin/emails', kind: 'quiet' },
    list(h.bug_reports.map((b) => ({ id: b.id, title: `${b.number}: ${b.body}`, detail: `${b.by ?? ''}${b.path ? `, ${b.path}` : ''}`, trailing: when(b.at), badge: { text: sev(b.severity), tone: b.severity === 'blocks_work' ? 'bad' : 'accent' }, to: `/admin/bug-reports/${b.id}` })), 'No open reports.', 'Open problem reports from staff'),
    { t: 'button', label: 'All reports', to: '/admin/bug-reports', kind: 'quiet' },
    list(h.client_errors.map((c, i) => ({ id: `e${i}`, title: c.message, detail: c.path, trailing: `${c.hits} ${c.hits === 1 ? 'time' : 'times'}, ${when(c.last_at)}` })), 'No browser errors recorded.', 'Browser errors on public pages')] };
}
export const healthChart = (h: Health): Block[] => [
  bars('Browser errors, by times seen', h.client_errors.slice(0, 8).map((c) => [c.path, c.hits, 'bad'] as [string, number, Tone])),
  bars('Emails', [['Queued', h.outbox_queued + h.email_jobs_pending, 'accent'], ['Failed', h.outbox_failed, h.outbox_failed ? 'bad' : 'ok']])];

// ---------------------------------------------------------------- kpis
export interface Board { week: string; prev: string; next: string | null; target_min: number; rate_target_pct: number;
  people: Array<{ id: string; name: string; role: string; claimed: number; replied: number; replied_on_time: number; won: number; messages_sent: number; milestones_delivered: number }> }
const onTime = (p: Board['people'][number]) => (p.replied ? Math.round((p.replied_on_time * 100) / p.replied) : null);
export function kpisDoc(b: Board): ViewDoc {
  const pull = [{ id: 'prev', label: 'Earlier week', to: `/admin/kpis?week=${b.prev}` }, ...(b.next ? [{ id: 'next', label: 'Later week', to: `/admin/kpis?week=${b.next}` }] : [])];
  return { title: `KPIs, week of ${new Date(`${b.week.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-CA', { month: 'long', day: 'numeric', timeZone: 'UTC' })}`, pull, path: '/admin/kpis', blocks: [
    { t: 'chips', items: [{ label: 'Earlier week', to: `/admin/kpis?week=${b.prev}` }, ...(b.next ? [{ label: 'Later week', to: `/admin/kpis?week=${b.next}` }] : [])] },
    { t: 'quiet', text: `A first reply is on time within ${b.target_min} minutes; the target is ${b.rate_target_pct}% on time. Change both under Settings.` },
    ...(b.people.length ? b.people.map((p): Block => { const o = onTime(p); return { t: 'card', blocks: [{ t: 'h3', text: p.name }, { t: 'quiet', text: p.role },
      { t: 'kv', rows: [['Leads claimed', String(p.claimed)], ['First replies', String(p.replied)], ['On time', o === null ? 'no replies' : `${o}% ${o < b.rate_target_pct ? '(below target)' : '(met)'}`], ['Won', String(p.won)], ['Messages sent', String(p.messages_sent)], ['Milestones delivered', String(p.milestones_delivered)]] }] }; }) : [list([], 'Nobody has a week to show yet.')])] };
}
export const kpisChart = (b: Board): Block[] => [
  bars(`On time, % (target ${b.rate_target_pct}%)`, b.people.map((p) => { const o = onTime(p); return [p.name, o ?? 0, o === null ? 'accent' : o < b.rate_target_pct ? 'warn' : 'ok', o === null ? 'no replies' : undefined] as [string, number, Tone, string | undefined]; })),
  bars('Leads claimed', b.people.map((p) => [p.name, p.claimed, 'accent'] as [string, number, Tone])),
  bars('Won', b.people.map((p) => [p.name, p.won, 'ok'] as [string, number, Tone]))];

// ---------------------------------------------------------------- bug reports
export interface Bug { id: string; number: string; status: 'new' | 'triaged' | 'fixed' | 'wont_fix'; severity: 'blocks_work' | 'annoying' | 'cosmetic'; portal: string; page_path: string; happened: string; created_at: string; fixed_in: string | null; screenshot_count: number; reporter: { id: string; name: string } | null;
  expected?: string | null; steps?: string | null; context?: Record<string, unknown>; client_logs?: Array<{ kind: string; msg: string }>; screenshots?: Array<{ path: string }>; admin_notes?: string | null }
export const STATUS_LABEL = { new: 'New', triaged: 'Triaged', fixed: 'Fixed', wont_fix: "Won't fix" } as const;
export const SEV_LABEL = { blocks_work: 'Blocks work', annoying: 'Annoying', cosmetic: 'Cosmetic' } as const;
const sevTone = (s: Bug['severity']): Tone => (s === 'blocks_work' ? 'bad' : s === 'annoying' ? 'warn' : 'accent');
export function bugsDoc(r: { reports: Bug[]; counts: Record<string, number> }, status: string, q: string | null): ViewDoc {
  const rows = r.reports.filter((b) => has(q, b.number, b.happened, b.page_path, b.reporter?.name));
  return { title: 'Bug reports', search: true, live: 60, path: '/admin/bug-reports', blocks: [
    { t: 'chips', items: [{ label: 'Open', to: '/admin/bug-reports', on: status === 'open' }, ...(['new', 'triaged', 'fixed', 'wont_fix'] as const).map((k) => ({ label: `${STATUS_LABEL[k]} (${r.counts[k] ?? 0})`, to: `/admin/bug-reports?status=${k}`, on: status === k }))] },
    { t: 'quiet', text: `Showing ${status === 'open' ? 'new and triaged' : status.replace('_', ' ')} reports.` },
    list(rows.map((b) => ({ id: b.id, title: `${b.number}: ${b.happened}`, detail: [b.page_path, b.reporter?.name].filter(Boolean).join(', '), trailing: when(b.created_at), badge: { text: `${SEV_LABEL[b.severity]}, ${STATUS_LABEL[b.status]}`, tone: b.status === 'fixed' ? 'ok' : sevTone(b.severity) }, to: `/admin/bug-reports/${b.id}` })), q ? 'No report matches that search.' : 'No reports here.')] };
}
/** `shots`: signed links to the report's pictures (made on the server, 5 minutes), in order. */
export function bugDoc(b: Bug, shots: string[] = []): ViewDoc {
  const blocks: Block[] = [{ t: 'badges', items: [{ text: SEV_LABEL[b.severity], tone: sevTone(b.severity) }, { text: STATUS_LABEL[b.status], tone: b.status === 'fixed' ? 'ok' : undefined }, { text: b.portal }, ...(b.fixed_in ? [{ text: `fixed in ${b.fixed_in}`, tone: 'ok' as const }] : [])] },
    { t: 'quiet', text: `Sent ${when(b.created_at)} by ${b.reporter?.name ?? 'someone who has left'} on ${b.page_path}` }, { t: 'h3', text: 'What happened' }, { t: 'p', text: b.happened }];
  if (b.expected) blocks.push({ t: 'h3', text: 'What was expected' }, { t: 'p', text: b.expected });
  if (b.steps) blocks.push({ t: 'h3', text: 'Steps' }, { t: 'p', text: b.steps });
  blocks.push(...shots.map((src, i): Block => ({ t: 'image', src, alt: `Picture ${i + 1} of ${b.number}`, fit: 'contain' })));
  if (b.admin_notes) blocks.push({ t: 'h3', text: 'Notes from the Admin' }, { t: 'p', text: b.admin_notes });
  blocks.push({ t: 'h2', text: 'Triage' }, form('triage', [pick('status', 'Status', b.status, (Object.keys(STATUS_LABEL) as Array<keyof typeof STATUS_LABEL>).map((k): [string, string] => [k, STATUS_LABEL[k]])), txt('fixed_in', 'Fixed in (release)', b.fixed_in ?? ''), long('note', 'Note', b.admin_notes ?? '')], act('bug_report_update', 'Save', { params: { id: b.id } })));
  if (b.client_logs?.length) blocks.push(list(b.client_logs.map((l, i) => ({ id: `l${i}`, title: l.msg, detail: l.kind })), '', `The browser's last ${b.client_logs.length} errors`));
  if (b.context) blocks.push({ t: 'h3', text: 'The browser and the build' }, { t: 'code', text: JSON.stringify(b.context, null, 2) });
  return { title: `${b.number}: ${SEV_LABEL[b.severity].toLowerCase()}`, blocks, path: `/admin/bug-reports/${b.id}` };
}

// ---------------------------------------------------------------- seo
export interface Seo {
  link: { status: string; account_email: string | null; property: string | null; last_sync_at: string | null; last_error: string | null; window_start: string | null; window_end: string | null; clicks: number; impressions: number; ctr: number | null; position: number | null; sitemap_path: string | null; sitemap_at: string | null; sitemap_error: string | null };
  pages: Array<{ path: string; clicks: number; impressions: number; ctr: number | null; position: number | null }>;
  queries: Array<{ query: string; clicks: number; impressions: number }>;
  striking: Array<{ id: number; path: string; reason: string; impressions: number; position: number | null; ctr: number | null; queries: Array<{ query: string }>; queued_at: string }>;
  coverage: Partial<Record<'indexed' | 'crawled' | 'discovered' | 'unknown' | 'other', number>>; wanted: number;
  not_indexed: Array<{ path: string; state: string; inspected_at: string }>;
  runs: Array<{ at: string; ok: boolean; pages: number; inspected: number; note: string | null }>;
  indexnow: { key_set: boolean; waiting: number; sent: number; failed: number; last_sent: string | null }; scope: string;
}
const buckets = (c: Seo['coverage']) => ({ indexed: 0, crawled: 0, discovered: 0, unknown: 0, other: 0, ...c });
export function seoDoc(d: Seo, fake: boolean, q: string | null): ViewDoc {
  const g = d.link, connected = g.status !== 'not_connected', synced = connected && !!g.last_sync_at, b = buckets(d.coverage);
  const inspected = b.indexed + b.crawled + b.discovered + b.unknown + b.other;
  const blocks: Block[] = [{ t: 'h2', text: 'Google Search Console' }];
  if (connected) {
    blocks.push({ t: 'badges', items: [{ text: g.status === 'connected' ? 'connected' : 'needs reconnecting', tone: g.status === 'connected' ? 'ok' : 'bad' }] },
      { t: 'p', text: `${g.account_email ?? ''}${g.property ? `, property ${g.property}` : ''}. ${g.last_sync_at ? `Last sync ${when(g.last_sync_at)}.` : 'The first sync runs within the hour.'} ${g.sitemap_at ? `Sitemap submitted ${when(g.sitemap_at)}.` : g.sitemap_error ? `Sitemap not accepted: ${g.sitemap_error}` : ''}${fake ? ' These are test fixtures, not real figures.' : ''}`.replaceAll('m..', 'm.') },
      { t: 'button', label: 'Sync on the next tick', kind: 'quiet', act: act('gsc_sync_now', 'Sync on the next tick') },
      { t: 'button', label: 'Disconnect', kind: 'quiet', act: act('gsc_disconnect', 'Disconnect', { kind: 'danger', confirm: 'Disconnect Search Console?' }) });
  } else blocks.push({ t: 'p', text: 'Not connected. Connect with the Google account that owns the Search Console property for this domain. Once a day the site then reads the last 28 days of searches, submits the sitemap and checks which pages Google has indexed.' },
    { t: 'button', label: 'Connect Search Console', kind: 'primary', act: act('gsc_connect', 'Connect Search Console') });
  if (g.last_error) blocks.push({ t: 'note', tone: 'warn', text: g.last_error });
  blocks.push(stats([[g.window_start ? `Clicks, ${g.window_start} to ${g.window_end}` : 'Clicks (28 days)', synced ? g.clicks : 'n/a'], ['Times shown in search', synced ? g.impressions : 'n/a'], ['Average position', synced ? pos(g.position) : 'n/a'], [`Indexed, of ${inspected} checked (${d.wanted} pages wanted)`, inspected ? b.indexed : 'n/a']]));
  blocks.push({ t: 'h2', text: 'Index coverage' });
  if (inspected) blocks.push({ t: 'kv', rows: [['Indexed', String(b.indexed)], ['Crawled, not indexed', String(b.crawled)], ['Discovered, not indexed', String(b.discovered)], ['Unknown to Google', String(b.unknown)], ['Other', String(b.other)]] });
  else blocks.push(list([], 'No page has been checked yet. Checks start with the first sync, a few pages a day.'));
  if (d.not_indexed.length) blocks.push(list(d.not_indexed.map((x, i) => ({ id: `n${i}`, title: x.path, detail: x.state, trailing: when(x.inspected_at) })), '', 'Not indexed yet'));
  const striking = d.striking.filter((x) => has(q, x.path));
  blocks.push({ t: 'h2', text: 'Pages worth writing again' });
  if (!striking.length) blocks.push(list([], synced ? 'No page is close to the first results or shown often with few clicks.' : 'This list fills from Search Console once it is connected and has data.'));
  for (const x of striking) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: x.path }, { t: 'quiet', text: `${rewriteReasonText(x.reason)}. Shown ${x.impressions}, position ${pos(x.position)}.` }, { t: 'quiet', text: x.queries.slice(0, 3).map((s) => s.query).join(', ') },
    { t: 'button', label: 'Written', kind: 'quiet', act: act('rewrite_done', 'Written', { params: { id: String(x.id), status: 'written' } }) }, { t: 'button', label: 'Drop', kind: 'quiet', act: act('rewrite_done', 'Drop', { params: { id: String(x.id), status: 'dropped' }, confirm: 'Drop this page from the list?' }) }] });
  blocks.push(list(d.pages.filter((x) => has(q, x.path)).map((x, i) => ({ id: `p${i}`, title: x.path, detail: `Clicks ${x.clicks}, shown ${x.impressions}, click rate ${pct(x.ctr)}`, trailing: `Position ${pos(x.position)}` })), 'No search figures yet.', 'Top pages in search'),
    list(d.queries.filter((x) => has(q, x.query)).map((x, i) => ({ id: `q${i}`, title: x.query, trailing: `${x.clicks} clicks, ${x.impressions} shown` })), 'No search figures yet.', 'Top searches'),
    { t: 'h2', text: 'IndexNow and scope' }, { t: 'p', text: `${d.indexnow.key_set ? `IndexNow is on: ${d.indexnow.waiting} waiting, ${d.indexnow.sent} sent${d.indexnow.failed ? `, ${d.indexnow.failed} gave up after five tries` : ''}${d.indexnow.last_sent ? `, last sent ${when(d.indexnow.last_sent)}` : ''}.` : 'IndexNow is off until a key is typed in Settings > Seo.'} Search scope is ${d.scope || 'core'}.` },
    list(d.runs.map((x, i) => ({ id: `r${i}`, title: x.ok ? 'Synced' : 'Failed', detail: `${x.pages} pages read, ${x.inspected} checked${x.note ? `, ${x.note}` : ''}`, trailing: when(x.at), badge: { text: x.ok ? 'ok' : 'failed', tone: x.ok ? 'ok' : 'bad' } })), 'No sync has run yet.', 'Sync history'));
  return { title: 'SEO', blocks, search: true, path: '/admin/seo' };
}
export const seoChart = (d: Seo): Block[] => { const b = buckets(d.coverage); return [
  parts('Index coverage', [['Indexed', b.indexed, 'ok'], ['Crawled, not indexed', b.crawled, 'warn'], ['Discovered, not indexed', b.discovered, 'warn'], ['Unknown to Google', b.unknown, 'bad'], ['Other', b.other, 'accent']]),
  bars('Top pages, clicks', d.pages.slice(0, 6).map((x) => [x.path, x.clicks, 'accent'] as [string, number, Tone]))]; };

// ---------------------------------------------------------------- seo pages
interface Fact { key: string; value: unknown; source: string; as_of: string; origin: 'feed' | 'manual'; fetched_at: string; stale: boolean }
interface Chain { slug: string; name: string; delivers: boolean; delivered_count: number | null; facts: Fact[] }
export interface Pages { chains: Chain[]; services: Array<{ slug: string; title: string }>; prices: Array<{ id: number; service: string; chain: string | null; price_from_cents: number; weeks_min: number; weeks_max: number; updated_at: string }>;
  pages: Array<{ path: string; indexable: boolean; facts: number; reasons: string[]; changed_at: string }>; totals: { pages: number; indexable: number }; feed_url: string | null; currency: string; gate: boolean; min_facts: number; max_age_h: number }
export const FACT_LABEL: Record<string, string> = { median_fee_usd: 'Median fee (US$, 7 days)', block_time_s: 'Block time (seconds)', tvl_usd: 'Total value locked (US$)', dex_volume_30d_usd: 'DEX volume, 30 days (US$)', top_dexes: 'Main exchanges' };
const show = (v: unknown) => (Array.isArray(v) ? v.map((x) => (x as { name?: string }).name ?? '').join(', ') : String(v));
export function seoPagesDoc(d: Pages, fake: boolean, today: string, q: string | null): ViewDoc {
  const title = (slug: string) => d.services.find((s) => s.slug === slug)?.title ?? slug;
  const chainName = (slug: string | null) => (slug ? d.chains.find((c) => c.slug === slug)?.name ?? slug : 'Every chain');
  const on = d.chains.filter((c) => c.delivers);
  const blocks: Block[] = [{ t: 'quiet', text: `A page for each service on each chain we deliver on, and its cost page. A page is indexable only when the chain is switched on, its figures are fresh (under ${d.max_age_h} hours), our price is entered and the page has at least ${d.min_facts} facts of its own. Until then people can open it, search engines are told not to index it, and nothing links to it. The gate and these numbers are in Settings under Seo.` },
    stats([['Chains we deliver on', on.length], ['Pages', d.totals.pages], ['Indexable pages', d.totals.indexable], ['Quality gate', d.gate ? 'On' : 'Off']]),
    { t: 'h2', text: 'Chain data feed' }, { t: 'p', text: d.feed_url ? `Read every hour from ${d.feed_url}.` : fake ? 'Test fixtures are used on this machine (they say so on every page).' : 'No feed address is set, so figures are typed below with their source and date. Set the address in Settings under Seo.' },
    { t: 'h2', text: 'Chains' }];
  for (const c of d.chains) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: c.name }, { t: 'badges', items: [{ text: c.delivers ? 'on' : 'off', tone: c.delivers ? 'ok' : undefined }, ...(c.facts.some((f) => f.stale) ? [{ text: 'stale', tone: 'warn' as const }] : [])] }, { t: 'quiet', text: `${c.facts.length ? `${c.facts.length} figures` : 'No figures'}${c.delivered_count !== null ? `, ${c.delivered_count} projects delivered` : ''}` },
    form(`chain-${c.slug}`, [flag('delivers', 'Delivers', c.delivers), num('delivered_count', `Projects delivered on ${c.name}`, c.delivered_count ?? '')], act('seo_chain_save', `Save ${c.name}`, { params: { slug: c.slug } }))] });
  blocks.push({ t: 'quiet', text: 'Switch a chain on only when we really deliver on it. Projects delivered is the number on our own records; leave it empty rather than estimate.' }, { t: 'h2', text: 'Chain figures' });
  if (!on.length) blocks.push(list([], 'Switch a chain on first.'));
  else {
    blocks.push(list(on.flatMap((c) => c.facts.map((f) => ({ id: `${c.slug}-${f.key}`, title: `${c.name}: ${FACT_LABEL[f.key] ?? f.key}`, detail: `${f.source}, ${f.as_of}, ${f.origin === 'feed' ? 'Feed' : 'Typed'}`, trailing: show(f.value), badge: f.stale ? { text: 'stale', tone: 'warn' as const } : undefined }))), 'No figure yet.'),
      form('fact-new', [pick('chain', 'Chain', on[0]!.slug, on.map((c): [string, string] => [c.slug, c.name]), true), pick('key', 'Figure', 'median_fee_usd', Object.entries(FACT_LABEL).filter(([k]) => k !== 'top_dexes'), true), num('value', 'Value', '', { required: true }), txt('source', 'Source', '', { required: true, hint: 'Who measured it' }), { id: 'as_of', kind: 'date', label: 'Date it describes', value: today, required: true }], act('seo_fact_save', 'Save figure')),
      { t: 'quiet', text: `A typed figure ages like feed data: after ${d.max_age_h} hours the chain's pages turn noindex until it is refreshed.` });
  }
  blocks.push({ t: 'h2', text: `Our prices (${d.currency})` });
  if (!d.prices.length) blocks.push(list([], 'No price is entered. Pages show no price until one is, and stay noindex.'));
  for (const p of d.prices) blocks.push({ t: 'card', blocks: [{ t: 'p', text: `${title(p.service)}, ${chainName(p.chain)}` }, { t: 'quiet', text: `From ${Math.round(p.price_from_cents / 100).toLocaleString('en-CA')}, ${p.weeks_min === p.weeks_max ? p.weeks_min : `${p.weeks_min} to ${p.weeks_max}`} weeks, updated ${when(p.updated_at)}` },
    { t: 'button', label: 'Remove', kind: 'quiet', act: act('seo_price_delete', 'Remove', { kind: 'danger', params: { id: String(p.id) }, confirm: `Remove the price for ${title(p.service)} on ${chainName(p.chain)}?` }) }] });
  blocks.push(form('price-new', [pick('service', 'Service', d.services[0]?.slug ?? '', d.services.map((s): [string, string] => [s.slug, s.title]), true), pick('chain', 'Chain', '', [['', 'Every chain'], ...d.chains.map((c): [string, string] => [c.slug, c.name])]), num('price_from', 'Starting price', '', { required: true }), num('weeks_min', 'Weeks from', '', { required: true }), num('weeks_max', 'Weeks to', '', { required: true })], act('seo_price_save', 'Save price')),
    { t: 'quiet', text: 'The price shown is the smallest scope we take on; a price for one chain wins over the price for every chain.' });
  const pages = d.pages.filter((p) => has(q, p.path));
  blocks.push(list(pages.map((p) => ({ id: p.path, title: p.path, detail: p.reasons.join(' '), trailing: `${p.facts} facts, ${when(p.changed_at)}`, badge: { text: p.indexable ? 'indexable' : 'noindex', tone: p.indexable ? 'ok' : 'accent' } })), q ? 'No page matches that search.' : 'No page yet. Pages appear when a chain is switched on.', `Pages (${d.totals.indexable} of ${d.totals.pages} indexable)`));
  return { title: 'Search pages', blocks, search: true, path: '/admin/seo/pages' };
}

// ---------------------------------------------------------------- self-healing
interface Incident { id: string; number: number; title: string; detail: string | null; status: 'open' | 'healing' | 'healed' | 'escalated'; money: boolean; last_seen: string; attempts: number; healed_at: string | null; healed_by: string | null; escalation_reason: string | null; resolution_note: string | null; tried: Array<{ at: string; action: string; playbook: string | null; result: string; verified: boolean | null }> }
interface Playbook { id: string; title: string; action_label: string; enabled: boolean; successes: number; failures: number; disabled_reason: string | null }
interface Crawlers { day: Array<{ engine: 'google' | 'bing'; hits: number; e5xx: number; slow: number; avg_ms: number }>; days: Array<{ day: string; hits: number; e5xx: number; slow: number; avg_ms: number }>; failing: Array<{ path: string; status: number; count: number; last: string }> }
export interface Heal { enabled: boolean; counts: { open: number; escalated: number; healed_7d: number; healed_by_playbook_7d: number; attempts_7d: number }; incidents: Incident[]; playbooks: Playbook[]; actions: Array<{ key: string; label: string }>;
  server: { reported_at: string | null; web_tag: string | null; web_health: string | null; disk_pct: number | null; cert_days: number | null }; crawlers?: Crawlers; note: string }
export function crawlerVerdict(c: Crawlers): string {
  const hits = c.day.reduce((n, d) => n + d.hits, 0);
  if (hits === 0) return 'No crawler visit reached the server in the last 24 hours.';
  const bad = c.day.reduce((n, d) => n + d.e5xx, 0), slow = c.day.reduce((n, d) => n + d.slow, 0);
  if (bad === 0 && slow === 0) return `${hits} crawler visits in the last 24 hours, no server error, none slow.`;
  return `${hits} crawler visits in the last 24 hours: ${bad} server error${bad === 1 ? '' : 's'}, ${slow} slow answer${slow === 1 ? '' : 's'} (5 seconds or more).`;
}
export function healDoc(s: Heal): ViewDoc {
  const needs = s.incidents.filter((i) => i.status === 'escalated'), fixing = s.incidents.filter((i) => i.status === 'open' || i.status === 'healing'), fixed = s.incidents.filter((i) => i.status === 'healed');
  const c = s.counts;
  const blocks: Block[] = [{ t: 'quiet', text: 'The site fixes its own problems from this library of fixes. What it cannot fix is listed first, with what was tried. Money is never fixed automatically.' },
    { t: 'p', text: `${c.escalated} need you, ${c.open} being fixed, ${c.healed_7d} fixed this week (${c.healed_by_playbook_7d} by a fix), ${c.attempts_7d} fixes run this week.` }, { t: 'h2', text: 'Needs you' }];
  if (!needs.length) blocks.push(list([], 'Nothing. Every problem this week cleared by itself or with a fix.'));
  for (const i of needs) blocks.push({ t: 'card', blocks: [{ t: 'h3', text: `#${i.number} ${i.title}` }, ...(i.money ? [{ t: 'badges', items: [{ text: 'money', tone: 'warn' }] } as Block] : []), { t: 'p', text: i.escalation_reason ?? '' }, ...(i.detail ? [{ t: 'quiet', text: i.detail } as Block] : []),
    list(i.tried.map((t, n) => ({ id: `t${n}`, title: t.playbook ?? t.action, detail: t.verified ? 'cleared' : t.verified === false ? 'did not clear' : t.result, trailing: when(t.at) })), 'Nothing tried yet.'),
    form(`resolve-${i.id}`, [txt('note', 'What fixed it', '', { required: true })], act('heal_resolve', 'Resolve', { params: { incident: i.id } })),
    ...(i.money ? [] : [form(`fix-${i.id}`, [pick('action', 'Fix to run next time', '', s.actions.map((a): [string, string] => [a.key, a.label]), true)], act('heal_save_fix', 'Save as fix', { params: { incident: i.id } }))])] });
  blocks.push(list(fixing.map((i) => ({ id: i.id, title: `#${i.number} ${i.title}`, detail: `${i.attempts} tried`, trailing: `last seen ${when(i.last_seen)}` })), 'Nothing right now.', 'Being fixed'),
    list(fixed.map((i) => ({ id: i.id, title: `#${i.number} ${i.title}`, detail: i.healed_by === 'playbook' ? 'by a fix' : i.healed_by === 'staff' ? `by an Admin: ${i.resolution_note ?? ''}` : 'cleared by itself', trailing: when(i.healed_at) })), 'Nothing needed fixing.', 'Fixed in the last 7 days'),
    { t: 'h2', text: 'Fix library' });
  if (!s.playbooks.length) blocks.push(list([], 'No fix yet.'));
  for (const p of s.playbooks) blocks.push({ t: 'card', blocks: [{ t: 'p', text: p.title }, { t: 'quiet', text: `${p.action_label}; ${p.successes} fixed, ${p.failures} failed${p.disabled_reason ? `; ${p.disabled_reason}` : ''}` },
    { t: 'button', label: p.enabled ? 'Switch off' : 'Switch on', kind: 'quiet', act: act('heal_playbook_toggle', p.enabled ? 'Switch off' : 'Switch on', { params: { id: p.id, enabled: !p.enabled } }) }] });
  if (s.crawlers) {
    const cr = s.crawlers;
    blocks.push({ t: 'h2', text: 'Search engine crawlers (24 hours)' }, { t: 'p', text: crawlerVerdict(cr) },
      ...(cr.day.length ? [list(cr.day.map((d) => ({ id: d.engine, title: d.engine === 'google' ? 'Googlebot' : 'Bingbot', detail: `${d.hits} visits, ${d.avg_ms} ms on average`, trailing: `${d.e5xx} server errors, ${d.slow} slow` })), '')] : []),
      ...(cr.failing.length ? [list(cr.failing.map((f) => ({ id: `${f.status} ${f.path}`, title: f.path, detail: `${f.count} answers ${f.status}`, trailing: when(f.last) })), '', 'Failing pages')] : []),
      { t: 'quiet', text: 'Counted at the server for crawlers verified by their address. Answers Cloudflare served from its cache do not reach the server.' });
  }
  const sv = s.server;
  blocks.push({ t: 'h2', text: 'The server' }, sv.reported_at ? { t: 'p', text: `Last report ${when(sv.reported_at)}: build ${sv.web_tag ?? 'unknown'}, ${sv.web_health ?? 'health unknown'}, disk ${sv.disk_pct ?? '?'}% used, certificate ${sv.cert_days ?? '?'} days left.` } : { t: 'quiet', text: 'The heal agent on the server has not reported yet. Server fixes wait until it does.' }, { t: 'quiet', text: s.note });
  return { title: 'Self-healing', blocks, live: 60, path: '/admin/self-healing' };
}
/** Admin > Reply channels (REQ-108): one card a channel, same rows and words as the website table (kit reply-watch model). */
export function replyChannelsDoc(rows: ReplyChannelRow[], now: Date): ViewDoc {
  return { title: 'Reply channels', live: 60, path: '/admin/reply-channels', blocks: [
    { t: 'quiet', text: 'Every message gets a reply within its window. A late one opens a To do.' },
    ...(rows.length ? rows.map((r): Block => { const h = replyHealth(r); return { t: 'card', blocks: [{ t: 'h3', text: r.label }, { t: 'badges', items: [{ text: HEALTH_WORDS[h], tone: h === 'ok' ? 'ok' : h === 'off' ? 'accent' : 'warn' }] },
      ...(r.missing && !r.connected ? [{ t: 'quiet', text: r.missing } as Block] : []),
      { t: 'kv', rows: [['Last message in', ago(r.last_in, now)], ['Last reply', ago(r.last_reply, now)], ['This week', `${r.code_7d} by code, ${r.assistant_7d} by the assistant, ${r.person_7d} by a person`], [`Waiting over ${r.window_minutes} min`, String(r.unanswered)]] }] }; }) : [list([], 'No reply channels yet.')])] };
}
export const healChart = (s: Heal): Block[] => [
  parts('Problems', [['Need you', s.counts.escalated, 'bad'], ['Being fixed', s.counts.open, 'warn'], ['Fixed this week', s.counts.healed_7d, 'ok']]),
  ...(s.crawlers?.days.length ? [spark('Googlebot visits by day', s.crawlers.days.map((d) => [d.day.slice(5), d.hits] as [string, number])), spark('Googlebot server errors by day', s.crawlers.days.map((d) => [d.day.slice(5), d.e5xx] as [string, number]))] : [])];
/** Admin > Lens (REQ-103): the last 7 days, the pages where people get stuck and where visits came from (AI answer engines
 *  named). Replays, heat maps and the live Watch page draw page copies and stay on the website. */
export interface LensOverview { totals: { views: number; sessions: number; rage: number; dead: number; avg_depth: number };
  pages: Array<{ path: string; device: LensDevice; views: number; rage: number; dead: number }>; channels: Array<{ channel: string; group: string; sessions: number }> }
export function lensDoc(d: LensOverview): ViewDoc {
  return { title: 'Lens', live: 60, path: '/admin/lens', blocks: [
    { t: 'quiet', text: 'Where people click, where they get stuck and how far they read on the public pages. Replays and the Watch page are on the website.' },
    { t: 'h2', text: 'Last 7 days' },
    { t: 'kv', rows: [['Page views', String(d.totals.views)], ['Visits', String(d.totals.sessions)], ['Read on average', `${d.totals.avg_depth}%`], ['Rage clicks', String(d.totals.rage)], ['Dead clicks', String(d.totals.dead)]] },
    { t: 'list', title: 'Pages where people get stuck', items: d.pages.map((p, i) => ({ id: `lens-page:${i}`, title: pageName(p), detail: `${p.views} views`, trailing: `${p.rage} rage, ${p.dead} dead` })), empty: 'No stuck pages yet.' },
    { t: 'list', title: 'Where visits came from', items: d.channels.map((c) => ({ id: `lens-channel:${c.channel}`, title: CHANNEL_LABEL[c.channel] ?? c.channel, detail: c.group === 'ai' ? 'AI answer engine' : undefined, trailing: String(c.sessions) })), empty: 'No visits kept yet.' }
  ] };
}
