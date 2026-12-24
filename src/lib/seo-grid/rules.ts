import { SOURCES, type SourceId } from '../../features/playbooks/sources.ts';
import { pick } from '../../features/seo-pages/text.ts';

// What a place page may say about local rules (REQ-024, REQ-033). Only four regions have been read: the UK, the EU, Canada and the US,
// each from official pages listed in features/playbooks/sources.ts with the day we read them. Every sentence names its publisher.
// Everywhere else the page says the review is coming soon and states no rule. Nothing here is legal advice.
export type Region = 'uk' | 'eu' | 'canada' | 'us';
const EU = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '));
export const regionOf = (iso: string): Region | null => (iso === 'GB' ? 'uk' : iso === 'CA' ? 'canada' : iso === 'US' ? 'us' : EU.has(iso) ? 'eu' : null);
interface Rule { text: string; id: SourceId }
const RULES: Record<Region, { name: string; rules: Rule[] }> = {
  uk: { name: 'the United Kingdom', rules: [
    { id: 'fca-marketing', text: 'a crypto promotion to UK consumers must use one of four lawful routes, such as approval by an authorised firm' },
    { id: 'fca-marketing', text: 'promotions need clear risk warnings and a 24-hour cooling-off period for new customers' },
    { id: 'fca-2023', text: 'bonuses for referring a friend are banned in crypto promotions' },
    { id: 'fca-2027', text: 'a full regime for crypto firms starts on 25 October 2027' }] },
  eu: { name: 'the European Union', rules: [
    { id: 'mica-7', text: 'where a white paper is required, no marketing may go out before it is published' },
    { id: 'mica-7', text: 'marketing must be fair, clear, not misleading and in line with the white paper' },
    { id: 'mica-4', text: 'a public offer of most crypto-assets needs a legal person and a published white paper, with some exemptions' },
    { id: 'esma-end', text: 'the transitional period for crypto service providers ended on 1 July 2026' }] },
  canada: { name: 'Canada', rules: [
    { id: 'csa-46-308', text: 'a token having a use does not settle whether an offering involves a security' },
    { id: 'csa-31-369', text: 'paid promotion by online creators must be disclosed clearly, and the issuer who hires them may be responsible for what they say' },
    { id: 'cb-influencer', text: 'a creator should disclose any material connection with the business they promote' },
    { id: 'csa-21-330', text: 'contests, bonuses and short deadlines that push people to rush are a concern in advertising by trading platforms' }] },
  us: { name: 'the United States', rules: [
    { id: 'sec-2026', text: 'the promises an issuer makes before a sale, on its website or social accounts, matter to how an asset is treated' },
    { id: 'ftc-faq', text: 'a paid endorsement must be disclosed clearly' },
    { id: 'ftc-101', text: 'US law can apply to a post made abroad when an effect on US consumers is reasonably foreseeable' }] }
};
const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
/** Every official page we read for a place's region, for the links under its text. */
export function regionSources(iso: string): Array<{ href: string; label: string }> {
  const r = regionOf(iso); if (!r) return [];
  return [...new Set(RULES[r].rules.map((x) => x.id))].map((id) => ({ href: SOURCES[id].url, label: `${SOURCES[id].publisher}: ${SOURCES[id].title}` }));
}
export interface PlaceRules { paragraph: string; short: string; reviewed: boolean }
export const RULES_GUIDE = '/playbooks/crypto-marketing-rules-by-region';

/** Two sentences about the rules, chosen by the page's address, with their publishers and the day we read them; or the coming soon line. */
export function placeRules(iso: string, name: string, key: string): PlaceRules {
  const region = regionOf(iso);
  if (!region) return { reviewed: false, short: `We have not reviewed the rules for ${name} yet, so we make no statement about them; your own adviser confirms what applies.`,
    paragraph: pick(key, 'soon', [`Rules for crypto marketing and token offers differ from place to place. Our review of the rules in ${name} is coming soon, so this page makes no statement about them. Ask your own legal adviser what applies to your project.`,
      `We have not yet reviewed the local rules for ${name}: that page is coming soon, and until then we say nothing about them. Your legal adviser decides what applies to your project.`,
      `A review of the rules that apply to a project in ${name} is coming soon. Nothing on this page is legal advice or a statement about them, and your own adviser should confirm what applies.`]) };
  const r = RULES[region], n = r.rules.length, a = pick(key, 'rule-a', r.rules.map((_, i) => i)), b = (a + 1 + pick(key, 'rule-b', Array.from({ length: n - 1 }, (_, i) => i))) % n;
  const [x, y] = [r.rules[a]!, r.rules[b]!], sx = SOURCES[x.id], sy = SOURCES[y.id];
  const same = sx.publisher === sy.publisher, last = sx.read > sy.read ? sx.read : sy.read;
  return { reviewed: true,
    short: `${sx.publisher} says ${x.text}. That is a summary of an official page read on ${day(sx.read)}, not legal advice.`,
    paragraph: `${pick(key, 'rule-i', [`For an audience in ${r.name}, official pages set some limits.`, `Two points from official pages for ${r.name}.`, `What official pages for ${r.name} say matters to the plan.`])} ${sx.publisher}: ${x.text}. ${same ? 'It adds that' : `${sy.publisher}:`} ${y.text}. We read ${same && sx.url === sy.url ? 'that page' : 'those pages'} on ${day(last)}; this is a summary, not legal advice, and your own adviser should confirm what applies.` };
}
