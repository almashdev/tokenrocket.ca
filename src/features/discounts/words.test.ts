import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clientCodeLine, codeLimits, prizeLine, useLine, type Code, type Codes } from './words.ts'

const c: Code = { id: '1', code: 'LAUNCH10', source: 'admin', words: '10% off', state: 'open', last_day: '2027-03-01', used: 1, max_uses: 10, max_per_client: 1, min_usd_cents: 50000, min_cad_cents: null, note: null, by: null, lead_id: null, uses: [] }
test('the limits of a code in one line', () => {
  assert.equal(codeLimits(c), 'until March 1, 2027, for prices from USD 500.00, 1 of 10 used, once for each client')
  assert.equal(codeLimits({ ...c, last_day: null, min_usd_cents: null, max_uses: null, max_per_client: null, used: 0 }), 'not used yet')
})
test('a use names who put it on, and what gave it back', () => {
  const u = { enquiry_id: 'e', number: 'TR-1', project_name: 'Orbit', cents: 10000, currency: 'usd', at: '', by: null, by_client: true, released_at: null, why: null }
  assert.equal(useLine(u), 'USD 100.00 off Orbit, put on by the client')
  assert.equal(useLine({ ...u, by_client: false, by: 'Sam', released_at: 'x', why: 'The project was cancelled' }), 'Given back, the project was cancelled: USD 100.00 off Orbit, put on by Sam')
})
test('the prize says when it has no value, and who waits', () => {
  const p: Codes = { rows: [], waiting: 2, prize: { on: true, prize: 'x', percent: 0, usd_cents: 0, cad_cents: 0 } }
  assert.match(prizeLine(p), /no value yet.*2 people wait/)
  assert.match(prizeLine({ ...p, prize: { ...p.prize, usd_cents: 5000 } }), /takes USD 50\.00 off one proposal/)
})
test('the client reads what to do with a code', () => {
  assert.equal(clientCodeLine({ code: 'A', words: '10% off', last_day: '2027-03-01', state: 'open', used: null }), '10% off. Type it on a proposal before you accept, until March 1, 2027.')
  assert.equal(clientCodeLine({ code: 'A', words: '10% off', last_day: null, state: 'used', used: { project_name: 'Orbit', cents: 500, currency: 'cad' } }), '10% off. Used on Orbit: CAD 5.00 off.')
})
