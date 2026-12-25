import { test } from 'node:test'
import assert from 'node:assert/strict'
import { owedTotal } from '@almash/kit/payments/owed'
import { moneyRows, owedRows, type Owed } from './owed.ts'

const o: Owed = { invoice_id: 'i1', project_id: 'p1', number: 'TR-1-1', label: 'Deposit', project_name: 'Orbit', currency: 'usd', cents: 30000, paid_cents: 0, due_on: '2026-12-01', overdue: true, sign_token: null, seen: null, offered: true, asked: false }

test('a row to pay: no link, so it gets its own Pay button, and the total comes with two rows', () => {
  const [r] = owedRows([o])
  assert.deepEqual(r, { key: 'i1', title: 'TR-1-1 Deposit', cents: 30000, currency: 'usd', dueOn: '2026-12-01', overdue: true, note: undefined, href: null, how: null })
  assert.equal(owedTotal(owedRows([o])), null)
  assert.deepEqual(owedTotal(owedRows([o, { ...o, invoice_id: 'i2', cents: 500 }])), { cents: 30500, currency: 'usd' })
  assert.equal(owedTotal(owedRows([o, { ...o, currency: 'cad' }])), null, 'two currencies are never added up')
})
test('a part payment, a deposit to sign for, a transfer on its way, no coin offered, a transfer Finance looks for', () => {
  assert.equal(owedRows([{ ...o, paid_cents: 20000 }], true)[0]!.note, 'Orbit · USD 200.00 of it is paid.')
  assert.equal(owedRows([{ ...o, sign_token: 'tok' }])[0]!.href, '/proposal/tok')
  assert.match(owedRows([{ ...o, seen: { amount: '500.37 USDC', chain: 'base', confirmations: 3, needed: 30 } }])[0]!.how!, /500\.37 USDC on Base: 3 of 30 confirmations/)
  assert.match(owedRows([{ ...o, offered: false }])[0]!.how!, /being set up/)
  const asked = owedRows([{ ...o, asked: true }])[0]!
  assert.ok(/Finance looks for it/.test(asked.note!) && asked.how === null, 'the button stays: the client decides')
})
test('the money of a project: only the lines that say something', () => {
  assert.deepEqual(moneyRows({ total_cents: 45200, later_cents: 0, paid_cents: 67800, refunded_cents: 0, back_cents: 22600, extras: [] }, [], 'cad'),
    [['Price now, with every change', 'CAD 452.00'], ['Paid', 'CAD 678.00'], ['Going back to you', 'CAD 226.00']])
  assert.deepEqual(moneyRows({ total_cents: 100000, later_cents: 50000, paid_cents: 20000, refunded_cents: 0, back_cents: 0, extras: [] }, [o], 'usd').slice(2), [['Still to pay now', 'USD 300.00'], ['Invoiced on delivery', 'USD 500.00']])
})
