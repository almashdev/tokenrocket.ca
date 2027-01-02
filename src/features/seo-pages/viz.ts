import { contractRows } from "../../lib/seo-grid/coins-added.ts"
import type { VizSection, VizStat } from "@almash/kit/seo-viz"

// REQ-081: maps a page's own figures and text blocks to the kit's visual board. No figure is made up here: every tile is a row of the
// facts table (value, label) and every card holds the text the page already wrote.
const ICONS: Record<string, string> = { chain: "chart", market: "coin", price: "tag", rules: "shield", work: "wrench", stage: "calendar", use: "users", place: "globe", weigh: "gauge", facts: "chart" }
export const blockIcon = (id: string) => ICONS[id] ?? "sparkle"
const KEY = /^(Our price|Our timeline|Median transaction fee|Block time|Total value locked|DEX volume|Projects we delivered)/
/** The facts table as a card: short values become tiles (the headline ones key), the full table with sources stays in the card. */
export function factsSection(heading: string, rows: Array<[string, string, string]>, paras: string[]): VizSection {
  const stats: VizStat[] = rows.filter(([, v]) => v.length <= 26).map(([k, v]) => ({ value: v, label: k, key: KEY.test(k) }))
  return { id: "facts", heading, icon: "chart", paras, stats, table: { head: ["Fact", "Value", "Source and date"], rows: rows.map(([k, v, s]) => [k, v, s.replace(/^\(|\)$/g, "")]) } }
}
/** An added coin's official site and contracts (coins-added.ts), in a card of their own so a long address can wrap. */
export const contractSection = (name: string, slug: string): VizSection[] => { const rows = contractRows(slug); return rows.length ? [{ id: "contract", heading: `${name} contract and official site`, icon: "chart", paras: [`Source: ${[...new Set(rows.map((r) => r[2]))].join(", ")}. Check an address on the project's own site before you use it.`], table: { head: ["Fact", "Value"], rows: rows.map(([k, v]) => [k, v]) } }] : [] }
export const textSection = (b: { id: string; heading: string; paragraphs: string[] }): VizSection => ({ id: b.id, heading: b.heading, icon: blockIcon(b.id), paras: b.paragraphs })
export const linkSection = (id: string, heading: string, items: Array<{ href: string; label: string }>, icon = "route"): VizSection => ({ id, heading, icon, paras: [], links: items })
