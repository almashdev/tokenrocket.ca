import test from "node:test"
import assert from "node:assert/strict"
import { decisionsFor, needsFor, setupFor } from "./needs.ts"

const money = { refunds_waiting: 1, refunds_approved: 2, transfers_to_match: 0, open_invoices: 4, overdue_invoices: 1 }
const all = { today: "2026-12-10", waiting: { leads: [{ late: true }], messages: [{ late: false }, { late: false }] }, late_milestones: 1, money,
  tasks: [{ priority: 1 }, { priority: 2, due: "2026-12-10" }, { priority: 2, due: "2026-12-11" }, { priority: 2, due: null }] }

test("people who wait come first, then the tasks due, then the rest; an empty line is left out", () => {
  assert.deepEqual(needsFor("admin", all).map((n) => `${n.count} ${n.label}`), ["2 client messages wait for an answer", "1 lead waits for a first reply", "2 tasks are urgent or due", "1 refund to decide", "2 approved refunds to send", "1 invoice is overdue", "1 milestone is past its date"])
  assert.equal(needsFor("admin", all)[1]!.late, true)
})
test("a role is shown only what it can act on", () => {
  assert.ok(!needsFor("sales", all).some((n) => /refund|invoice/.test(n.label)))
  assert.ok(!needsFor("finance", all).some((n) => /decide|milestone/.test(n.label)))
  assert.deepEqual(needsFor("delivery", { today: "2026-12-10" }), [])
})
test("late projects are counted as the list Late counts them, and stand in for the milestones", () => {
  const late = (n: number) => needsFor("delivery", { today: "2026-12-10", late_milestones: 3, late_projects: n }).map((x) => `${x.count} ${x.label} ${x.href}`)
  assert.deepEqual(late(2), ["2 projects are late /staff/projects?status=late"])
  assert.deepEqual(late(0), [])
  assert.deepEqual(needsFor("finance", { today: "2026-12-10", late_projects: 2 }), [])
})
test("Admin home lists only what waits for a decision", () => {
  assert.deepEqual(decisionsFor({ money, reviews: { received: 2 }, bugs: { new: 0 }, drafts: null }).map((n) => n.label), ["refund to decide", "reviews to publish or hide"])
})
test("set-up reminders go away once done, and a part that could not be read is not called missing", () => {
  assert.equal(setupFor({ settings: { "ledger.usd_cad": "", "brand.legal_name": "" }, wallets: 0, prices: 0, gsc: false, chains: 0, seo_prices: 0 }).length, 7)
  assert.deepEqual(setupFor({ settings: { "ledger.usd_cad": "1.38" }, wallets: 1, prices: 3, gsc: true, chains: 2, seo_prices: 1 }), [])
  assert.deepEqual(setupFor({ settings: {}, wallets: null, prices: null, gsc: null }), [])
})
