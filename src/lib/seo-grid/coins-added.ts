import type { Coin } from '@almash/kit/crypto-coins';

// Three coins the kit's open list does not hold yet (it is built from an older token list). Each fact was read on Jan 2 2027; the pages
// are named in docs/changes (0157). When the kit's list holds one of them, its row there is used and only the contract facts come from here.
// This list is for information pages only: what a client can pay in is app.crypto_asset, and these three are not in it.
export interface AddedCoin { slug: string; name: string; symbol: string; site: string; decimals: number; source: string; /** the contract by network, by the names of the kit's NETWORK_NAMES */ contracts: Readonly<Record<string, string>> }
const ZRO = '0x6985884C4392D348587B19cb9eAAf157F13271cd';
export const ADDED: readonly AddedCoin[] = [
  { slug: 'arbitrum', name: 'Arbitrum', symbol: 'ARB', site: 'arbitrum.foundation', decimals: 18, source: 'Arbitrum Foundation', contracts: { Ethereum: '0xB50721BCf8d664c30412Cfbc6cf7a15145234ad1', Arbitrum: '0x912CE59144191C1204E64559FE8253a0e49E6548' } },
  { slug: 'pepe', name: 'Pepe', symbol: 'PEPE', site: 'pepe.vip', decimals: 18, source: 'pepe.vip', contracts: { Ethereum: '0x6982508145454Ce325dDbE47a25d4ec3d2311933' } },
  { slug: 'layerzero', name: 'LayerZero', symbol: 'ZRO', site: 'layerzero.network', decimals: 18, source: 'Etherscan, open token lists', contracts: { Ethereum: ZRO, Optimism: ZRO, 'BNB Chain': ZRO, Polygon: ZRO, Base: ZRO, Arbitrum: ZRO, 'Avalanche C-Chain': ZRO } }
];
export const addedBySlug = (slug: string): AddedCoin | null => ADDED.find((a) => a.slug === slug) ?? null;
/** The kit's rows with the added coins it does not hold. */
export const withAdded = (rows: readonly Coin[]): Coin[] => { const have = new Set(rows.map((r) => r.slug)); return [...rows, ...ADDED.filter((a) => !have.has(a.slug)).map((a) => ({ slug: a.slug, name: a.name, symbol: a.symbol, networks: Object.keys(a.contracts) }))]; };
/** The contract facts of an added coin as rows: networks that share one address share one row. */
export function contractRows(slug: string): Array<[string, string, string]> {
  const a = addedBySlug(slug); if (!a) return [];
  const by = new Map<string, string[]>(); for (const [n, c] of Object.entries(a.contracts)) by.set(c, [...(by.get(c) ?? []), n]);
  return [['Official site', a.site, a.source], ...[...by].map(([c, n]): [string, string, string] => [n.length > 1 ? `Contract, the same on all ${n.length} networks` : `Contract on ${n[0]}`, c, a.source]), ['Decimals', String(a.decimals), 'block explorer']];
}
