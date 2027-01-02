import { test } from 'node:test'
import assert from 'node:assert/strict'
import { missingIn, type Draft } from './missing.ts'

const full: Draft = { summary: 'We launch it.', weeks: 6, canadian: false, total_cents: 1000, lines: [{}], milestones: [{ title: 'Plan', week: 1 }] }
const client = { email: 'ada@example.test', country: 'US' }
const fields = (d: Draft | null, c = client) => missingIn(d, c).map((x) => x.field)
test('a whole proposal misses nothing', () => assert.deepEqual(fields(full), []))
test('before the first save everything is missing', () => assert.deepEqual(fields(null), ['summary', 'line_name_0', 'weeks', 'ms_title_0']))
test('a line without a price, and a milestone after the last week', () => assert.deepEqual(fields({ ...full, total_cents: 0, milestones: [{ title: 'Plan', week: 1 }, { title: 'Launch', week: 9 }] }), ['line_name_0', 'ms_week_1']))
test('no address, and a client in Canada without HST', () => {
  assert.deepEqual(missingIn(full, { email: null, country: 'CA' }).map((x) => x.field), ['client', 'canadian'])
  assert.deepEqual(missingIn({ ...full, canadian: true }, { ...client, country: 'CA' }), [])
})
