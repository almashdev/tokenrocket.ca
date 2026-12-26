import { STAGES, USE_CASES, stageBySlug, useBySlug } from './dims.ts';

// The address grammar of the grid (REQ-071), pure so a unit test covers it:
//   <base page>[/stage/<stage>][/for/<use case>][/in/<place>]            base = /services/<service>/<chain> or /cost/<service>/<chain>
//   /compare/<kind>/...[/for/<use case>][/in/<place>]                    comparisons take a use case and a place, no stage
// A page is built from the base page and the dimension tables when it is asked for, so the count is arithmetic.
export interface Mods { stage: string | null; use: string | null; place: string | null }
export const NO_MODS: Mods = { stage: null, use: null, place: null };

/** Reads the segments after a base page. Null when the order, a key or a stage or use-case slug is wrong. The place slug is checked by the caller. */
export function parseMods(rest: readonly string[], o: { stages: boolean } = { stages: true }): Mods | null {
  const m: Mods = { stage: null, use: null, place: null }; let i = 0;
  if (o.stages && rest[i] === 'stage') { if (!stageBySlug(rest[i + 1])) return null; m.stage = rest[i + 1]!; i += 2; }
  if (rest[i] === 'for') { if (!useBySlug(rest[i + 1])) return null; m.use = rest[i + 1]!; i += 2; }
  if (rest[i] === 'in') { if (!rest[i + 1]) return null; m.place = rest[i + 1]!; i += 2; }
  return i === rest.length ? m : null;
}
export const modPath = (m: Mods): string => `${m.stage ? `/stage/${m.stage}` : ''}${m.use ? `/for/${m.use}` : ''}${m.place ? `/in/${m.place}` : ''}`;

// ---- comparisons ---------------------------------------------------------------------------------------------
export type CompareKind = 'chains' | 'services' | 'in-house-vs-agency' | 'launchpad-vs-own-launch';
export interface Compare { kind: CompareKind; a: string; b: string | null; service: string | null; chain: string | null; base: string; rest: string[] }
export const LAUNCH_SERVICE = 'token-launch-strategy';
const SLUG = /^[a-z][a-z0-9-]{1,60}$/;
const pair = (s: string | undefined): [string, string] | null => { const [a, b, ...x] = (s ?? '').split('-vs-'); return a && b && !x.length && SLUG.test(a) && SLUG.test(b) && a < b ? [a, b] : null; };
/** /compare/<segments>: chains/<a>-vs-<b>/<service>, services/<a>-vs-<b>/<chain>, in-house-vs-agency/<service>/<chain>, launchpad-vs-own-launch/<chain>. */
export function parseCompare(segs: readonly string[]): Compare | null {
  const [k, x, y, ...rest] = segs;
  if (k === 'chains') { const p = pair(x); return p && y && SLUG.test(y) ? { kind: k, a: p[0], b: p[1], service: y, chain: null, base: `/compare/chains/${x}/${y}`, rest } : null; }
  if (k === 'services') { const p = pair(x); return p && y && SLUG.test(y) ? { kind: k, a: p[0], b: p[1], service: null, chain: y, base: `/compare/services/${x}/${y}`, rest } : null; }
  if (k === 'in-house-vs-agency') return x && y && SLUG.test(x) && SLUG.test(y) ? { kind: k, a: x, b: null, service: x, chain: y, base: `/compare/${k}/${x}/${y}`, rest } : null;
  if (k === 'launchpad-vs-own-launch') { const r = [y, ...rest].filter((v): v is string => !!v); return x && SLUG.test(x) ? { kind: k, a: x, b: null, service: LAUNCH_SERVICE, chain: x, base: `/compare/${k}/${x}`, rest: r } : null; }
  return null;
}
/** Every comparison base the base pages support: both sides must be pages themselves. */
export function compareBases(pages: ReadonlyArray<{ service: string; chain: string }>): string[] {
  const has = new Set(pages.map((p) => `${p.service}/${p.chain}`)); const services = [...new Set(pages.map((p) => p.service))].sort(); const chains = [...new Set(pages.map((p) => p.chain))].sort();
  const out: string[] = [];
  for (const s of services) for (let i = 0; i < chains.length; i++) for (let j = i + 1; j < chains.length; j++) if (has.has(`${s}/${chains[i]}`) && has.has(`${s}/${chains[j]}`)) out.push(`/compare/chains/${chains[i]}-vs-${chains[j]}/${s}`);
  for (const c of chains) {
    const ss = services.filter((s) => has.has(`${s}/${c}`));
    for (let i = 0; i < ss.length; i++) for (let j = i + 1; j < ss.length; j++) out.push(`/compare/services/${ss[i]}-vs-${ss[j]}/${c}`);
    for (const s of ss) out.push(`/compare/in-house-vs-agency/${s}/${c}`);
    if (has.has(`${LAUNCH_SERVICE}/${c}`)) out.push(`/compare/launchpad-vs-own-launch/${c}`);
  }
  return out;
}

// ---- the variants of one base page ------------------------------------------------------------------------------------
const combos = (stages: boolean): string[] => (stages ? [null, ...STAGES.map((x) => x.slug)] : [null]).flatMap((stage) => [null, ...USE_CASES.map((x) => x.slug)].map((use) => modPath({ stage, use, place: null })));
/** What follows a base page, with no place: '' first, then every stage and use case. Service and cost pages have both, comparisons a use case only. */
export const STAGE_VARIANTS: readonly string[] = combos(true), USE_VARIANTS: readonly string[] = combos(false);
