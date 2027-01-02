import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { MENU, currentHref, dailyFor, menuFor, pagesFor } from "./menu.ts"
import { readOpen, writeOpen } from "./nav-state.ts"

const ROLES = ["admin", "sales", "delivery", "finance"]
const APP = join(import.meta.dirname, "..", "..", "app")
const pageFiles = (d: string): string[] => readdirSync(join(APP, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? pageFiles(`${d}/${f.name}`) : f.name === "page.tsx" ? [d] : []))
const pages = [...pageFiles("staff"), ...pageFiles("admin")]

test("every staff and admin page is on the menu, and every line opens a page", () => {
  const hrefs = MENU.flatMap((g) => g.items.map((i) => i.href))
  assert.equal(new Set(hrefs).size, hrefs.length, "no address twice")
  for (const p of pages.filter((x) => !x.includes("["))) assert.ok(hrefs.includes(`/${p}`), `/${p} is not in src/features/portal/menu.ts`)
  for (const h of hrefs) assert.ok(existsSync(join(APP, h, "page.tsx")), `${h} opens no page`)
})
test("a role sees each label once, no empty group, and Admin pages only as Admin", () => {
  for (const r of ROLES) {
    const labels = pagesFor(r).map((i) => i.label)
    assert.equal(new Set(labels).size, labels.length, `${r} sees a label twice`)
    assert.ok(menuFor(r).every((g) => g.items.length > 0) && menuFor(r).length <= 7)
    assert.equal(dailyFor(r).length, 4, `${r} has four daily pages`)
    if (r !== "admin") assert.ok(!pagesFor(r).some((i) => i.href.startsWith("/admin")))
  }
  assert.deepEqual(menuFor("delivery").find((g) => g.id === "money")?.items.map((i) => i.label), ["Expenses"], "of the money pages, Delivery has its own expenses only")
  assert.ok(!menuFor("delivery").some((g) => g.id === "site"), "a group a role cannot use is hidden")
})
test("the current page: the longest line that holds it, Today only exactly", () => {
  const all = pagesFor("admin").map((i) => i.href)
  assert.equal(currentHref("/staff", all), "/staff")
  assert.equal(currentHref("/staff/leads/origins", all), "/staff/leads/origins")
  assert.equal(currentHref("/staff/leads/abc", all), "/staff/leads")
  assert.equal(currentHref("/admin/seo/pages", all), "/admin/seo/pages")
  assert.equal(currentHref("/staff/proposals/abc", all), "/staff/enquiries")
  assert.equal(currentHref("/staff/bug-reports/abc", all), "/admin/bug-reports")
  assert.equal(currentHref("/staff/nope", all), null)
})
test("every portal page names its own tab", () => {
  const seen = new Map<string, string>()
  for (const p of [...pages, ...pageFiles("investor")]) {
    const src = readFileSync(join(APP, p, "page.tsx"), "utf8")
    const title = /export const metadata[^=]*= \{ title: ["'`]([^"'`]+)/.exec(src)?.[1]
    assert.ok(title || /generateMetadata/.test(src), `${p} has no title`)
    if (title) { assert.ok(!seen.has(title), `${p} and ${seen.get(title)} are both called ${title}`); seen.set(title, p) }
  }
})
test("the menu cookie: what was opened comes back, anything else is ignored", () => {
  assert.deepEqual(readOpen(writeOpen({ leads: true, money: false })), { leads: true, money: false })
  assert.deepEqual(readOpen("<script>.1_leads.7_x"), {})
  assert.deepEqual(readOpen(undefined), {})
})
