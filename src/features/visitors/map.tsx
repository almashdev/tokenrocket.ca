import { Empty, Table } from "@/features/portal/ui"
import { MAP_H, MAP_W, countryName, dots, type MapRow } from "./countries"

// The visitor map: where the last 24 hours of visits came from, by country. Counts only, never a person or an address.
// Drawn here as plain shapes (no map tiles, nothing third-party): a latitude and longitude grid with one dot a country.
export function VisitorMap({ rows, unknown }: { rows: MapRow[]; unknown: number }) {
  const { dots: d, unplaced } = dots(rows)
  const total = rows.reduce((n, r) => n + r.day, 0), live = rows.reduce((n, r) => n + r.live, 0)
  if (!rows.length) return <Empty>No visits with a known country in the last 24 hours.{unknown ? ` ${unknown} came without one.` : ""}</Empty>
  return (
    <div className="space-y-4">
      <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="img" aria-label={`Visitor map: ${total} visits from ${rows.length} countries in the last 24 hours, ${live} on the site now`} className="w-full h-auto rounded-lg border border-white/10 bg-[#050b16]">
        {Array.from({ length: 11 }, (_, i) => <line key={`v${i}`} x1={(i + 1) * 60} y1={0} x2={(i + 1) * 60} y2={MAP_H} stroke="rgba(255,255,255,0.06)" />)}
        {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1={0} y1={(i + 1) * 60} x2={MAP_W} y2={(i + 1) * 60} stroke="rgba(255,255,255,0.06)" />)}
        <line x1={0} y1={MAP_H / 2} x2={MAP_W} y2={MAP_H / 2} stroke="rgba(255,255,255,0.14)" />
        {d.map((c) => (
          <g key={c.code}>
            <title>{`${c.name}: ${c.day} in 24 hours, ${c.live} now${c.hot ? `, ${c.hot} with strong interest` : ""}`}</title>
            <circle cx={c.x} cy={c.y} r={c.r} fill={c.live ? "rgba(220,38,38,0.55)" : "rgba(255,255,255,0.22)"} stroke={c.live ? "#f87171" : "rgba(255,255,255,0.5)"} strokeWidth={c.hot ? 2 : 1} />
            {c.r >= 9 && <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#fff">{c.code}</text>}
          </g>))}
      </svg>
      <p className="text-xs font-mono text-white/50">Red dots have someone on the site now. A thicker ring marks strong interest. Dot size follows the visits in the last 24 hours.{unknown ? ` ${unknown} visits came without a country.` : ""}</p>
      <Table head={["Country", "On the site now", "Last 24 hours", "Strong interest"]} rows={[...rows].sort((a, b) => b.day - a.day).map((r) => [countryName(r.country), r.live, r.day, r.hot])} />
      {unplaced.length > 0 && <p className="text-xs font-mono text-white/50">Listed above but not drawn: {unplaced.map((r) => r.country).join(", ")}.</p>}
    </div>)
}
