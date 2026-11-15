// How chains and coins are named to people (the database keeps the codes).
const CHAINS: Record<string, string> = { bitcoin: 'Bitcoin', ethereum: 'Ethereum', base: 'Base', tron: 'Tron (TRC-20)', solana: 'Solana' };
export const chainName = (c: unknown): string => CHAINS[String(c)] ?? String(c ?? '');
/** A link to the transaction on a public block explorer, for staff and receipts. */
export function txUrl(chain: string, hash: string): string | null {
  const h = encodeURIComponent(hash);
  switch (chain) {
    case 'bitcoin': return `https://mempool.space/tx/${h}`;
    case 'ethereum': return `https://etherscan.io/tx/${h}`;
    case 'base': return `https://basescan.org/tx/${h}`;
    case 'tron': return `https://tronscan.org/#/transaction/${h}`;
    case 'solana': return `https://solscan.io/tx/${h}`;
    default: return null;
  }
}
