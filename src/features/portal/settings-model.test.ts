import test from "node:test"
import assert from "node:assert/strict"
import { emailName, fieldOf, findSettings, parse, sectionsOf, show, type SettingRow } from "./settings-model.ts"

const row = (key: string, value: unknown, grp: string): SettingRow => ({ key, value, grp, label: `DB ${key}`, is_public: false })
const BANDS = [{ id: "a", label: "Up to $10k", score: 10 }, { id: "b", label: "More", score: 20 }]
const ROWS = [row("billing.refund_finance_limit_cents", 100000, "billing"), row("billing.tax_bp_ca", 1300, "billing"), row("form.budget_bands", BANDS, "form"), row("game.on", false, "game"),
  row("ledger_card_fee_bps", 0, "ledger"), row("brand.name", "TokenRocket", "brand"), row("new.thing", 3, "brand_new"), row("social.topics", ["One", "Two"], "social"), row("form.stages", [{ id: "idea", label: "Idea" }], "form")]

test("a value is typed in plain units and comes back as it was stored", () => {
  for (const r of ROWS) {
    const f = fieldOf(r)
    assert.deepEqual(parse(f.kind, f.shown, r.value), { ok: true, value: r.value }, r.key)
  }
  assert.equal(fieldOf(ROWS[0]!).shown, "1000")
  assert.equal(show("percent", 50), "0.5")
  assert.deepEqual(parse("percent", "4.35", 0), { ok: true, value: 435 })
})
test("what cannot be stored is refused in plain words", () => {
  for (const [kind, typed, old] of [["number", "ten", 1], ["number", "-3", 1], ["number", "", 1], ["dollars", "1.234", 1], ["json", "{", {}], ["options", "a | words", BANDS], ["options", "a | x | 1\na | y | 2", BANDS], ["options", "", BANDS]] as const) assert.equal(parse(kind, typed, old).ok, false, `${kind} ${typed}`)
})
test("no setting is out of reach, and the card fees nobody uses are not offered", () => {
  const s = sectionsOf(ROWS)
  assert.deepEqual(s.flatMap((x) => x.fields.map((f) => f.key)).sort(), ROWS.map((r) => r.key).filter((k) => k !== "ledger_card_fee_bps").sort())
  assert.equal(s.find((x) => x.id === "brand_new")?.fields[0]?.label, "DB new.thing")
})
test("the search reads the name, the help and the value", () => {
  const s = sectionsOf(ROWS), keys = (q: string) => findSettings(s, q).map((x) => x.field.key)
  assert.deepEqual(keys("hst"), ["billing.tax_bp_ca"])
  assert.deepEqual(keys("tokenrocket"), ["brand.name"])
  assert.deepEqual(keys("  "), [])
})
test("an email has a plain name even when the database has none", () => {
  assert.equal(emailName("staff_enquiry_new", null), "A new enquiry")
  assert.equal(emailName("staff_other_thing", null), "Other thing")
})
