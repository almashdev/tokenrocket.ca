import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changePrice, refundLine, depositLeft, shutWords } from './words.ts'

test('a closed proposal says what happened and always has a next step', () => {
  const v = { status: 'expired', expires_at: '2026-12-20', project: null }
  assert.deepEqual(shutWords(v), { text: 'This proposal closed on December 20, 2026. Nothing was signed and you owe nothing.', ask: true, to: null })
  assert.match(shutWords({ ...v, status: 'withdrawn' }).text, /^We withdrew this proposal/)
  const newer = shutWords({ ...v, asked: true, newer: 'tok2' })
  assert.ok(newer.to!.href === '/proposal/tok2' && !newer.ask, 'a newer one comes before asking')
  assert.ok(!shutWords({ ...v, asked: true }).ask && /We have your request/.test(shutWords({ ...v, asked: true }).text))
  assert.equal(shutWords({ ...v, status: 'accepted', project: { id: 'p1', status: 'cancelled' } }).to!.href, '/account/projects/p1')
})
test('the deposit asks for what is left, and a change says up, down or free', () => {
  assert.equal(depositLeft({ total_cents: 50000, paid_cents: 20000 }), 30000)
  assert.deepEqual([null, 0, 12000, -12000].map((c) => changePrice(c, 'usd')), ['no charge', 'no charge', 'USD 120.00 before tax', 'USD 120.00 less, before tax'])
})
test('a refund that waits for a yes says when it is for a lower price, and what the client owes now', () => {
  const a = { credit: true, owes_cents: 0, status: 'waiting', currency: 'usd' }
  assert.equal(refundLine(a), 'For a lower price.')
  assert.match(refundLine({ ...a, owes_cents: 200000 })!, /owes USD 2,000\.00 on this project now\. Decline/)
  assert.equal(refundLine({ ...a, credit: false }), null)
  assert.equal(refundLine({ ...a, status: 'done' }), null)
})
