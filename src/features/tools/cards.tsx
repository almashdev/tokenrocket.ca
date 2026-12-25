import Link from "next/link"
import { TOOLS, toolPath, type Tool } from "./plan"

export function ToolCards({ skip, level: H, compact = false }: { skip?: Tool; level: "h2" | "h3"; compact?: boolean }) {
  return (
    <ul className={`grid gap-4 ${compact ? "sm:grid-cols-3" : skip ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"}`}>{TOOLS.filter((t) => t.slug !== skip).map((t) => (
      <li key={t.slug} className="relative p-5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-red-600/40 transition-colors">
        <H className="text-lg font-sans font-bold text-white"><Link href={toolPath(t.slug)} className="hover:text-red-400 after:absolute after:inset-0">{t.name}</Link></H>
        {!compact && <p className="mt-2 text-sm text-white/70 font-mono leading-relaxed">{t.blurb}</p>}
      </li>))}</ul>
  )
}
