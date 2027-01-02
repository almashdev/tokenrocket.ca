import test from "node:test"
import assert from "node:assert/strict"
import { actionsFor, decisionQueues, decisionsFor, inWords, needsFor, nextFor, queuesFor, setupFor } from "./needs.ts"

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

const more = { ...all, late_projects: 2, counts: { pool: 3, open_enquiries: 5 }, live: { projects_live: 4, unread_alerts: 6 } }
const shown = (role: string, d = more) => queuesFor(role, d).map((q) => `${q.value} ${q.label}${q.note ? ` (${q.note})` : ""}${q.urgent ? "!" : ""}`)
test("the Today head has six tiles for every role, with what is late marked, and holds all that waits", () => {
  assert.deepEqual(shown("admin"), ["2 Client messages", "1 Leads to answer (1 late)!", "2 Tasks due", "3 Refunds (1 to decide, 2 to send)", "1 Payments (1 overdue)!", "2 Late projects!"])
  assert.deepEqual(shown("sales"), ["2 Client messages", "1 Leads to answer (1 late)!", "2 Tasks due", "3 Open pool", "2 Late projects!", "5 Open enquiries"])
  assert.deepEqual(shown("delivery"), ["2 Client messages", "2 Tasks due", "2 Late projects!", "5 Open enquiries", "4 Projects live", "6 Unread alerts"])
  assert.deepEqual(shown("finance"), ["2 Tasks due", "2 Refunds to send", "0 Transfers to match", "1 Overdue!", "4 Invoices open", "6 Unread alerts"])
  for (const role of ["admin", "sales", "delivery", "finance"]) for (const n of needsFor(role, { ...more, waiting: role === "finance" ? null : more.waiting })) assert.ok(role === "delivery" && /lead/.test(n.label) || queuesFor(role, more).some((q) => q.href === n.href), `${role}: ${n.label}`)
  assert.deepEqual(queuesFor("sales", { today: "2026-12-10" }), [])
})
test("the head says what waits in one sentence, and its buttons hold the good next step", () => {
  assert.equal(inWords(needsFor("admin", all)), "2 client messages wait for an answer, 1 lead waits for a first reply and 2 tasks are urgent or due.")
  assert.equal(inWords([{ count: 1, label: "refund to decide", href: "/" }]), "1 refund to decide.")
  assert.equal(inWords([]), "")
  for (const role of ["admin", "sales", "delivery", "finance"]) assert.ok(actionsFor(role).some((x) => x.href === nextFor(role)[1]), role)
})
test("Admin home has a tile for every kind of decision that could be read", () => {
  const q = decisionQueues({ money, reviews: { received: 2 }, bugs: {}, drafts: 0, closing: 0, asks: 1, failed_emails: 3, escalated: 0 })
  assert.deepEqual(q.map((x) => x.value), [1, 0, 1, 0, 0, 3, 0, 2, 0])
  assert.deepEqual(q.filter((x) => x.urgent).map((x) => x.label), ["Failed emails"])
  assert.deepEqual(decisionQueues({ money: null, drafts: null }), [])
})
