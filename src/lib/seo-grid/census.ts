import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pick } from '../../features/seo-pages/text.ts';

// The 2021 census facts of 1,383 Canadian places (kit place-data, Statistics Canada Open Licence), for the place pages: who lives
// there and which languages they speak at home, which is what a community plan needs. A place with no row gets nothing.
interface Row { population?: number; density?: number; growth?: number; medianAge?: number; ageShare?: Record<string, number>; languageShare?: Record<string, number> }
interface File { source: { name: string; url: string }; rows: Record<string, Row> }
let file: File | null = null;
const load = (): File => (file ??= (() => { const p = join(process.cwd(), 'node_modules', '@almash', 'kit', 'data', 'place-data', 'census.json'); return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as File) : { source: { name: '', url: '' }, rows: {} }; })());
export const CENSUS_SOURCE = { label: 'Statistics Canada, Census of Population 2021', url: 'https://www150.statcan.gc.ca/n1/en/type/data?text=98100002' };
export interface PlaceCensus { stats: Array<[string, string]>; paragraph: string }
export function placeCensus(slug: string, name: string, key: string): PlaceCensus | null {
  const r = load().rows[slug]; if (!r || r.medianAge === undefined) return null;
  const work = r.ageShare?.['15 to 64'], g = r.growth, l = r.languageShare;
  const en = l?.English, fr = l?.French, other = l?.['Other languages'];
  const stats: Array<[string, string]> = [['Median age (2021 census)', String(r.medianAge)], ...(work !== undefined ? [['Aged 15 to 64', `${work}%`] as [string, string]] : []), ...(g !== undefined ? [['Population change, 2016 to 2021', `${g > 0 ? '+' : ''}${g}%`] as [string, string]] : []),
    ...(r.density !== undefined ? [['People per square kilometre', r.density.toLocaleString('en-CA')] as [string, string]] : []), ...(en !== undefined ? [['Mostly English at home', `${en}%`] as [string, string]] : []), ...(fr !== undefined ? [['Mostly French at home', `${fr}%`] as [string, string]] : []), ...(other !== undefined ? [['Mostly another language at home', `${other}%`] as [string, string]] : [])];
  const age = pick(key, 'age', [`The 2021 census gives ${name} a median age of ${r.medianAge}${work !== undefined ? `, with ${work}% of residents aged 15 to 64` : ''}.`, `Half the residents of ${name} were younger than ${r.medianAge} in the 2021 census${work !== undefined ? `, and ${work}% were aged 15 to 64` : ''}.`, `In the 2021 census the median resident of ${name} was ${r.medianAge} years old${work !== undefined ? `; ${work}% were between 15 and 64` : ''}.`]);
  const lang = en === undefined || fr === undefined || other === undefined ? '' : ` At home ${en}% spoke mostly English, ${fr}% mostly French and ${other}% mostly another language.${fr >= 20 ? ' A community plan here needs French from the first post, not as a later translation.' : other >= 20 ? ' For a local event or a local channel, ask members which language they prefer before you write the first post.' : ''}`;
  return { stats, paragraph: `${age}${lang}` };
}
