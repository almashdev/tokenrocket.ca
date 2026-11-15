import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatUnits, parseUnits, quoteUnits, rateText, unitsToCents, walletUri } from './amount.ts';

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
  assert.equal(walletUri('bitcoin', 'bc1qexample', 100_000n, 8), 'bitcoin:bc1qexample?amount=0.001');
  assert.equal(walletUri('tron', 'TAddr', 5n, 6), 'TAddr');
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
