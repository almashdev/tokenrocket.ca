import type { SiteData } from "@/lib/site-types"
import { TrustFacts } from "../ui"
import { HomeSection } from "./head"

const formatNumber = (n: number) => (n >= 1000000 ? `${(n / 1000000).toFixed(0)}m` : n >= 1000 ? `${(n / 1000).toFixed(0)}k` : String(n))
const REPORTED = ["Real members and real activity, never inflated counts", "Actions people took: joins, sign-ups and quest completions", "What ran on each channel and what we change next"]

// Figures show only when a stat has its source (the database decides). Without one, the section says what every report holds.
export function ResultsSection({ s }: { s: SiteData }) {
  return (
    <HomeSection id="results" kicker="Results" title={s.stats.length ? "Proven Execution." : "Reports You Can"} accent={s.stats.length ? "Real Outcomes." : "Check."}>
      {s.stats.length > 0 ? (
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {s.stats.map((stat) => (
            <div key={stat.code} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col-reverse items-center justify-end gap-1 text-center">
              <dt className="text-xs sm:text-sm text-white/70 font-mono leading-tight">{stat.label}</dt>
              <dd className="text-2xl sm:text-3xl font-sans font-extrabold text-red-500 leading-none tabular-nums">{formatNumber(stat.value)}{stat.suffix}</dd>
            </div>))}
        </dl>) : (
        <ul className="space-y-3">{REPORTED.map((line) => <li key={line} className="p-4 rounded-xl bg-white/[0.03] border border-white/10 text-sm sm:text-base text-white/80 font-mono">{line}</li>)}</ul>)}
      <div className="space-y-4">
        <h3 className="text-xl font-sans font-bold text-white">How we deal with you</h3>
        <TrustFacts s={s} />
      </div>
    </HomeSection>
  )
}
