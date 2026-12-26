// The hero's launch sequence: Strategy, Community, Launch, Orbit light up one after another along a line, the way a
// mission board counts down, then start over. CSS only, decorative (the same list is in the page's Process section),
// fixed size, transform and opacity only. Static and fully lit with reduced motion.
const STEPS = ["Strategy", "Community", "Launch", "Orbit"]

export function LaunchTrack() {
  return (
    <ol className="ltrack" aria-hidden="true">
      {STEPS.map((s, i) => <li key={s} style={{ ["--k" as string]: i }}><span className="ltrack__dot" /><span className="ltrack__name">{s}</span></li>)}
      <span className="ltrack__line"><i /></span>
    </ol>
  )
}
