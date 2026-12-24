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
  /** Lowest package price per service in US cents; empty until an Admin turns pricing.show_on_site on. */
  price_from?: Array<{ slug: string; cents: number }>;
}
export const setting = (s: SiteData, key: string): string => { const x = s.settings[key]; return typeof x === 'string' ? x : ''; };
export const options = (s: SiteData, key: string): Option[] => { const x = s.settings[key]; return Array.isArray(x) ? (x as Option[]).filter((o) => o && typeof o.id === 'string') : []; };
export const list = (s: SiteData, key: string): string[] => { const x = s.settings[key]; return Array.isArray(x) ? (x as unknown[]).filter((o): o is string => typeof o === 'string') : []; };
export const telegramUrl = (s: SiteData): string | null => { const h = setting(s, 'brand.telegram_handle').replace(/^@/, ''); return /^[A-Za-z0-9_]{3,64}$/.test(h) ? `https://t.me/${h}` : null; };
