// One programmatic page as app.seo_page returns it. Every figure is from the database: a fact that is missing is
// simply absent, and the page then says nothing about it.
export type Family = 'tr1' | 'tr4';
export interface Fact<T = number> { value: T; source: string; as_of: string }
export interface Dex { name: string; volume_30d_usd?: number }
export interface SeoPage {
  family: Family; path: string; lastmod: string | null
  score: { facts: number; fresh: boolean; priced: boolean; indexable: boolean; reasons: string[] }
  service: { slug: string; title: string; summary: string; outcome: string; includes: string[]; steps: Array<{ title: string; text: string }> }
  chain: { slug: string; name: string; vm: string | null; token_standard: string | null; explorers: string[]; wallets: string[]; delivered_count: number | null }
  facts: { median_fee_usd?: Fact; block_time_s?: Fact; tvl_usd?: Fact; dex_volume_30d_usd?: Fact; top_dexes?: Fact<Dex[]> }
  price: { from_cents: number; currency: string; weeks_min: number; weeks_max: number; updated_at: string } | null
  also_searched: string[]
  related: Array<{ path: string; label: string }>
}
