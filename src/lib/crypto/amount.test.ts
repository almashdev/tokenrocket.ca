import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatUnits, parseUnits, quoteUnits, rateText, unitsToCents, payLink, shortAddress } from './amount.ts';

test('a stablecoin at one to one: cents become units exactly, rounded to whole cents', () => {
  assert.equal(quoteUnits(791000, '1', 6, 2), 7_910_000_000n);
  assert.equal(formatUnits(7_910_000_000n, 6), '7910');
  assert.equal(formatUnits(7_910_370_000n, 6, 2), '7910.37');
});
test('a CAD invoice in USDT at 1.4: 7910.00 CAD is 5650 USDT', () => {
  assert.equal(quoteUnits(791000, '1.4', 6, 2), 5_650_000_000n);
});
test('the amount is rounded up, never down, to the shown precision', () => {
  // 100.00 at 3 per coin is 33.333333..., shown to 2 decimals: 33.34
  assert.equal(quoteUnits(10000, '3', 6, 2), 33_340_000n);
  // 400.00 USD of ETH at 3999.99: 0.10000025 ETH, shown to 7 decimals: 0.1000003
  assert.equal(formatUnits(quoteUnits(40000, '3999.99', 18, 7), 18), '0.1000003');
  // and what is quoted is worth at least what is due
  for (const [due, rate] of [[12345, '0.7'], [1, '93123.456'], [999999, '1.3999'], [50000, '61234.5']] as const) {
    const u = quoteUnits(due, rate, 8, 8);
    assert.ok(unitsToCents(u, rate, 8) >= BigInt(due) - 1n, `${due} at ${rate}`);
    assert.ok(unitsToCents(u - 1n, rate, 8) < BigInt(due), `${due} at ${rate} is the smallest`);
  }
});
test('Bitcoin in satoshis', () => {
  assert.equal(quoteUnits(10000, '100000', 8, 8), 100_000n);
  assert.equal(formatUnits(100_000n, 8), '0.001');
});
test('decimals parse exactly and refuse what is not a plain amount', () => {
  assert.equal(parseUnits('0.000000000000000001', 18), 1n);
  assert.equal(parseUnits('12', 2), 1200n);
  assert.throws(() => parseUnits('1e3', 6));
  assert.throws(() => parseUnits('1.234', 2));
  assert.throws(() => parseUnits('-1', 2));
});
test('a provider price becomes an exact decimal; nonsense is refused', () => {
  assert.equal(rateText(93123.45), '93123.45');
  assert.equal(rateText(1), '1');
  assert.equal(rateText(0.0000001234), '0.0000001234');
  for (const v of [0, -1, Number.NaN, Infinity, '5', null, 1e13]) assert.equal(rateText(v), null);
});
test('a quote refuses a zero amount or a bad rate', () => {
  assert.throws(() => quoteUnits(0, '1', 6, 2));
  assert.throws(() => quoteUnits(100, '0', 6, 2));
  assert.throws(() => quoteUnits(100, '1,5', 6, 2));
  assert.throws(() => quoteUnits(100, '1', 6, 8));
});

const EVM = '0x52908400098527886E0F7030069857D2E4169EE7', USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', USDT = '0xdAC17F958D2ee523a2206206994597C13D831ec7';
const SOL = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
test('payment links: one per coin, in the form of its network, with the exact amount', () => {
  // Bitcoin, BIP 21: whole bitcoin, 8 decimals
  assert.equal(payLink({ chain: 'bitcoin', address: 'bc1qexample', units: 100_000n, decimals: 8 }), 'bitcoin:bc1qexample?amount=0.001');
  assert.equal(payLink({ chain: 'bitcoin', address: 'bc1qexample', units: 1n, decimals: 8 }), 'bitcoin:bc1qexample?amount=0.00000001');
  // ETH, EIP-681: wei, and the chain id
  assert.equal(payLink({ chain: 'ethereum', address: EVM, contract: null, units: 1_000_000_000_000_000_001n, decimals: 18 }), `ethereum:${EVM}@1?value=1000000000000000001`);
  assert.equal(payLink({ chain: 'base', address: EVM, units: 200_012_300_000_000_000n, decimals: 18 }), `ethereum:${EVM}@8453?value=200012300000000000`);
  // tokens, EIP-681: a transfer on the token's contract, to our address, in its smallest unit
  assert.equal(payLink({ chain: 'base', address: EVM, contract: USDC, units: 4_000_120_000n, decimals: 6 }), `ethereum:${USDC}@8453/transfer?address=${EVM}&uint256=4000120000`);
  assert.equal(payLink({ chain: 'ethereum', address: EVM, contract: USDT, units: 1n, decimals: 6 }), `ethereum:${USDT}@1/transfer?address=${EVM}&uint256=1`);
  // Solana Pay: whole coins, and the mint for a token
  assert.equal(payLink({ chain: 'solana', address: SOL, units: 1_234_567_891n, decimals: 9 }), `solana:${SOL}?amount=1.234567891`);
  assert.equal(payLink({ chain: 'solana', address: SOL, contract: MINT, units: 5_650_370_000n, decimals: 6 }), `solana:${SOL}?amount=5650.37&spl-token=${MINT}`);
  // Tron has no shared form: the page gives the address alone
  assert.equal(payLink({ chain: 'tron', address: 'TAddr', contract: 'TToken', units: 5n, decimals: 6 }), null);
});
// EIP-681: ethereum:<contract>@<chain id>/transfer?address=<who is paid>&uint256=<integer in the token's smallest unit>. The contracts are
// the issuers' own (developers.circle.com/stablecoins/usdc-contract-addresses and tether.to/en/supported-protocols, read Jan 2 2027).
// Tether names no USDT of its own on Base, so we do not offer one.
const ISSUED: Record<string, { id: number; contract: string }> = { 'usdt-ethereum': { id: 1, contract: USDT }, 'usdc-ethereum': { id: 1, contract: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' }, 'usdc-base': { id: 8453, contract: USDC } };
const assets = [...readFileSync(new URL('../../../db/migrations/0027_crypto_payments.sql', import.meta.url), 'utf8').matchAll(/^ {2}\('([a-z]+-[a-z]+)', '([a-z]+)', '([A-Z]+)', '[^']+', (\d+), (?:'([^']+)'|null),/gm)].map((m) => ({ code: m[1]!, chain: m[2]!, symbol: m[3]!, decimals: Number(m[4]), contract: m[5] ?? null }));
test('every ERC-20 coin we take has its issuer and network here', () => { assert.ok(assets.length >= 9); assert.deepEqual(assets.filter((a) => a.contract?.startsWith('0x')).map((a) => a.code).sort(), Object.keys(ISSUED).sort()); });
for (const [code, want] of Object.entries(ISSUED)) test(`the payment link of ${code} is a valid EIP-681 token transfer`, () => {
  const a = assets.find((x) => x.code === code)!; assert.equal(a.decimals, 6); assert.equal(a.contract, want.contract);
  const m = /^ethereum:(0x[0-9a-fA-F]{40})@(\d+)\/transfer\?address=(0x[0-9a-fA-F]{40})&uint256=(\d+)$/.exec(payLink({ chain: a.chain, address: EVM, contract: a.contract, units: parseUnits('5650.37', a.decimals), decimals: a.decimals })!);
  assert.ok(m); assert.deepEqual(m.slice(1), [want.contract, String(want.id), EVM, '5650370000']);
});
test('no payment link rounds an amount a floating point number would lose', () => {
  const big = 9_007_199_254_740_993n; // 2^53 + 1
  assert.ok(payLink({ chain: 'ethereum', address: EVM, units: big, decimals: 18 })!.endsWith('value=9007199254740993'));
  assert.ok(payLink({ chain: 'base', address: EVM, contract: USDC, units: big, decimals: 6 })!.endsWith('uint256=9007199254740993'));
  assert.ok(payLink({ chain: 'solana', address: SOL, contract: MINT, units: big, decimals: 6 })!.includes('amount=9007199254.740993&'));
  assert.ok(payLink({ chain: 'bitcoin', address: 'bc1q', units: 2_099_999_999_999_999n, decimals: 8 })!.endsWith('amount=20999999.99999999'));
});
test('an address is checked by its ends', () => { assert.equal(shortAddress(EVM), '0x5290...9EE7'); assert.equal(shortAddress('short'), 'short'); });
