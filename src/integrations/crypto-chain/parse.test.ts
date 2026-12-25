import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esploraTransfers, evmTransfers, solanaTransfer, tronTransfers } from './parse.ts';
import { simplePrice } from '../rates/parse.ts';

const since = '2026-11-01T00:00:00.000Z', t = (iso: string) => Math.floor(Date.parse(iso) / 1000);
const H = (c: string) => c.repeat(64);

test('Bitcoin: each output to the address, confirmations from the tip, nothing before the watch', () => {
  const w = { chain: 'bitcoin', asset_code: 'btc-bitcoin', contract: null, decimals: 8, address: 'bc1qours', since, confirmations: 2 };
  const txs = [
    { txid: H('a'), status: { confirmed: true, block_height: 100, block_time: t('2026-11-02T00:00:00Z') }, vout: [{ scriptpubkey_address: 'bc1qother', value: 5 }, { scriptpubkey_address: 'bc1qours', value: 150000 }] },
    { txid: H('b'), status: { confirmed: false }, vout: [{ scriptpubkey_address: 'bc1qours', value: 2000 }] },
    { txid: H('c'), status: { confirmed: true, block_height: 50, block_time: t('2026-10-01T00:00:00Z') }, vout: [{ scriptpubkey_address: 'bc1qours', value: 9 }] },
    { txid: 'not-a-hash', status: {}, vout: [{ scriptpubkey_address: 'bc1qours', value: 1 }] }];
  const out = esploraTransfers(txs, 101, w);
  assert.deepEqual(out.map((x) => [x.tx_hash[0], x.idx, x.units, x.confirmations]), [['a', 1, '150000', 2], ['b', 0, '2000', 0]]);
});

test('EVM token: only the right contract to our address; the chain coin only from plain successful sends', () => {
  const ours = '0x52908400098527886E0F7030069857D2E4169EE7', usdc = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
  const w = { chain: 'base', asset_code: 'usdc-base', contract: usdc, decimals: 6, address: ours, since, confirmations: 30 };
  const ts = String(t('2026-11-03T00:00:00Z'));
  const rows = [
    { hash: '0x' + H('1'), to: ours.toLowerCase(), contractAddress: usdc.toLowerCase(), value: '500370000', confirmations: '31', blockNumber: '7', timeStamp: ts, from: '0xAb', logIndex: '4' },
    { hash: '0x' + H('2'), to: ours.toLowerCase(), contractAddress: '0x' + '9'.repeat(40), value: '500370000', confirmations: '31', timeStamp: ts },
    { hash: '0x' + H('3'), to: '0x' + '1'.repeat(40), contractAddress: usdc, value: '1', confirmations: '1', timeStamp: ts }];
  const out = evmTransfers(rows, w);
  assert.equal(out.length, 1);
  assert.deepEqual([out[0]!.units, out[0]!.idx, out[0]!.confirmations, out[0]!.from], ['500370000', 4, 31, '0xab']);
  const native = evmTransfers([
    { hash: '0x' + H('4'), to: ours, value: '1000', isError: '0', input: '0x', confirmations: '2', timeStamp: ts },
    { hash: '0x' + H('5'), to: ours, value: '1000', isError: '1', input: '0x', confirmations: '2', timeStamp: ts },
    { hash: '0x' + H('6'), to: ours, value: '0', isError: '0', input: '0x', confirmations: '2', timeStamp: ts }], { ...w, asset_code: 'eth-base', contract: null });
  assert.deepEqual(native.map((x) => x.tx_hash.slice(-1)), ['4']);
});

test('Tron: confirmed when the solidified list has it; other tokens and senders out', () => {
  const usdt = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', ours = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE';
  const w = { chain: 'tron', asset_code: 'usdt-tron', contract: usdt, decimals: 6, address: ours, since, confirmations: 20 };
  const ms = Date.parse('2026-11-04T00:00:00Z');
  const data = [
    { transaction_id: H('d'), to: ours, from: 'TFrom', value: '1000000', block_timestamp: ms, type: 'Transfer', token_info: { address: usdt } },
    { transaction_id: H('e'), to: ours, value: '2000000', block_timestamp: ms, type: 'Transfer', token_info: { address: usdt } },
    { transaction_id: H('f'), to: ours, value: '2000000', block_timestamp: ms, type: 'Transfer', token_info: { address: 'TFake' } }];
  const out = tronTransfers(data, new Set([H('d')]), w);
  assert.deepEqual(out.map((x) => [x.tx_hash[0], x.confirmations]), [['d', 20], ['e', 0]]);
});

test('Solana: the owner balance change in the mint; failed or outgoing transactions are not payments', () => {
  const mint = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', ours = 'OurWa11et1111111111111111111111111111111111';
  const w = { chain: 'solana', asset_code: 'usdc-solana', contract: mint, decimals: 6, address: ours, since, confirmations: 32 };
  const sig = { signature: '5'.repeat(88), slot: 1000, confirmationStatus: 'confirmed' };
  const tx = (pre: string, post: string, err: unknown = null) => ({ blockTime: t('2026-11-05T00:00:00Z'), meta: { err,
    preTokenBalances: [{ owner: ours, mint, uiTokenAmount: { amount: pre } }], postTokenBalances: [{ owner: ours, mint, uiTokenAmount: { amount: post } }, { owner: 'Other', mint, uiTokenAmount: { amount: '99' } }] } });
  assert.deepEqual(solanaTransfer(tx('100', '250100'), sig, 1010, w)?.units, '250000');
  assert.equal(solanaTransfer(tx('100', '250100'), sig, 1010, w)?.confirmations, 11);
  assert.equal(solanaTransfer(tx('100', '250100'), { ...sig, confirmationStatus: 'finalized' }, 1010, w)?.confirmations, 32);
  assert.equal(solanaTransfer(tx('100', '250100'), sig, 99999, w)?.confirmations, 31, 'never confirmed before it is finalized');
  assert.equal(solanaTransfer(tx('250100', '100'), sig, 1010, w), null);
  assert.equal(solanaTransfer(tx('100', '250100', { InstructionError: [] }), sig, 1010, w), null);
});

test('prices: the coin in the currency, or nothing', () => {
  assert.equal(simplePrice({ bitcoin: { usd: 93123.5 } }, 'bitcoin', 'usd'), '93123.5');
  assert.equal(simplePrice({ bitcoin: { cad: 1 } }, 'bitcoin', 'usd'), null);
  assert.equal(simplePrice({ bitcoin: { usd: -3 } }, 'bitcoin', 'usd'), null);
  assert.equal(simplePrice(null, 'bitcoin', 'usd'), null);
});

test('an answer of the wrong shape is a network we could not read, never "nothing arrived"', () => {
  const w = { chain: 'bitcoin', asset_code: 'btc-bitcoin', contract: null, decimals: 8, address: 'bc1qours', since, confirmations: 2 };
  for (const bad of [null, undefined, 'busy', { error: 'x' }]) {
    assert.throws(() => esploraTransfers(bad, 100, w), /WatcherShape/);
    assert.throws(() => evmTransfers(bad, w), /WatcherShape/);
    assert.throws(() => tronTransfers(bad, new Set(), w), /WatcherShape/);
  }
  assert.throws(() => esploraTransfers([], Number.NaN, w), /WatcherShape/);
});
