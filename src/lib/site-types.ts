export interface Faq { q: string; a: string }
export interface Step { title: string; text: string }
export interface Service {
  slug: string; title: string; summary: string; outcome: string; icon: string; intro: string;
  includes: string[]; steps: Step[]; faq: Faq[]; seo_title: string; seo_description: string; sort: number; updated_at: string;
}
export interface Option { id: string; label: string }
export interface Stat { code: string; value: number; suffix: string; label: string }
export interface Legal { code: 'privacy' | 'terms'; title: string; published_at: string; body: string }
export interface SiteData {
  settings: Record<string, unknown>;
  services: Service[];
  stats: Stat[];
  legal: Legal[];
  redirects: Array<{ from: string; to: string; code: number }>;
  content_at: string | null;
  case_studies?: CaseCard[]; reviews?: PublicReviews | null; team?: TeamMember[];
  /** Lowest package price per service in US cents; empty until an Admin turns pricing.show_on_site on. */
  price_from?: Array<{ slug: string; cents: number }>;
}
/** A published case study as the lists show it (0078); `result` is its first figure. */
export interface CaseCard { slug: string; title: string; name: string | null; challenge: string; updated_at: string; result: { label: string; value: string; unit: string } | null }
/** A live personal page (0083); `photo` is the file's name. */
export interface TeamMember { handle: string; name: string; headline: string | null; photo: string | null; updated_at: string }
/** Published reviews, only from reviews.minimum_to_show on. */
export interface PublicReviews { count: number; average: string; rows: Array<{ rating: number; body: string | null; at: string; name: string | null }> }
export const cases = (s: Pick<SiteData, 'case_studies'>): CaseCard[] => s.case_studies ?? [];
export const publicReviews = (s: Pick<SiteData, 'reviews'>): PublicReviews | null => s.reviews ?? null;
export const team = (s: Pick<SiteData, 'team'>): TeamMember[] => s.team ?? [];
export const setting = (s: SiteData, key: string): string => { const x = s.settings[key]; return typeof x === 'string' ? x : ''; };
/** The one sentence that names the company behind the site (REQ-037). The name is Admin > Settings > Legal name. */
export const COMPANY = 'Almash Corp', COMPANY_PLACE = 'Toronto, Ontario, Canada';
export const operatedBy = (s: Pick<SiteData, 'settings'>): string => `TokenRocket is run by ${s.settings['brand.legal_name'] || COMPANY}, ${COMPANY_PLACE}.`;
export const options = (s: SiteData, key: string): Option[] => { const x = s.settings[key]; return Array.isArray(x) ? (x as Option[]).filter((o) => o && typeof o.id === 'string') : []; };
export const list = (s: SiteData, key: string): string[] => { const x = s.settings[key]; return Array.isArray(x) ? (x as unknown[]).filter((o): o is string => typeof o === 'string') : []; };
export const telegramUrl = (s: SiteData): string | null => { const h = setting(s, 'brand.telegram_handle').replace(/^@/, ''); return /^[A-Za-z0-9_]{3,64}$/.test(h) ? `https://t.me/${h}` : null; };
