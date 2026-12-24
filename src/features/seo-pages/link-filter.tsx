"use client"

import { useId, useState } from "react"

// A long list of links that a person can search (REQ-004): grouped and folded until a letter is typed, so 700 coins are one short
// screen on a phone. Every link is in the page's HTML, folded or not, so search engines still follow all of them.
export type LinkItem = [href: string, label: string, extra?: string]
const link = "inline-flex items-center min-h-11 px-3 py-1.5 rounded-full border border-white/10 text-sm font-mono text-white/80 hover:border-red-600/40 hover:text-white"
const Links = ({ items }: { items: LinkItem[] }) => <ul className="flex flex-wrap gap-2">{items.map(([href, label, extra]) => <li key={href} className="min-w-0 max-w-full"><a href={href} className={link}><span className="min-w-0">{label}{extra ? <span className="text-white/50"> {extra}</span> : null}</span></a></li>)}</ul>
const MOST = 120
export function LinkFilter({ groups, noun, hint }: { groups: Array<{ name: string; items: LinkItem[] }>; noun: string; hint: string }) {
  const [q, setQ] = useState(""), id = useId(), t = q.trim().toLowerCase()
  const all = groups.flatMap((g) => g.items), found = t ? all.filter(([, label, extra]) => `${label} ${extra ?? ""}`.toLowerCase().includes(t)) : []
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor={id} className="block text-sm font-mono text-white/70">Find a {noun}</label>
        <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={hint} autoComplete="off" className="w-full max-w-md h-12 px-4 rounded-lg bg-white/5 border border-white/20 text-white font-mono text-base placeholder:text-white/50 focus-visible:outline-2 focus-visible:outline-red-500" />
        <p role="status" className="text-sm font-mono text-white/60">{t ? (found.length === 0 ? `No ${noun} matches that. Try fewer letters.` : `${found.length.toLocaleString("en-CA")} of ${all.length.toLocaleString("en-CA")} match${found.length > MOST ? `. The first ${MOST} are shown` : ""}.`) : `${all.length.toLocaleString("en-CA")} in the list.`}</p>
      </div>
      {t ? <Links items={found.slice(0, MOST)} /> : (
        <div className="divide-y divide-white/10 border-y border-white/10">{groups.map((g) => (
          <details key={g.name}><summary className="flex items-center justify-between gap-4 min-h-12 cursor-pointer font-sans font-semibold text-white hover:text-red-400"><span>{g.name}</span><span className="text-sm font-mono font-normal text-white/60">{g.items.length.toLocaleString("en-CA")}</span></summary>
            <div className="pb-4"><Links items={g.items} /></div></details>))}</div>)}
    </div>)
}
