import type { Metadata } from "next"
import Link from "next/link"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { CtaBand } from "@/features/site/ui"
import { pageInfo } from "@/lib/pages"
import { site, team } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"
import { operatedBy } from "@/lib/site-types"
import { photoUrl } from "@/lib/team"

const info = pageInfo("/about")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/about" })

const p = "text-white/70 font-mono leading-relaxed"
const h = "text-2xl font-bold text-white pt-4"
export default async function About() {
  const s = await site()
  return (
    <InnerPage title="About TokenRocket" kicker="About" crumbs={[["Home", "/"], ["About"]]}>
      <JsonLd json={pageGraph({ path: "/about", trail: [["Home", "/"], ["About"]] })} />
      <p className={p}>TokenRocket is a Web3 growth agency. We help crypto teams launch properly and keep growing after the launch: the strategy, the community, the creators and the campaigns, run as one plan.</p>
      <h2 className={h}>What we do</h2>
      <ul className="space-y-2">{s.services.map((v) => <li key={v.slug} className={p}><Link className="underline hover:text-red-500" href={`/services/${v.slug}`}>{v.title}</Link>: {v.summary}</li>)}</ul>
      <h2 className={h}>How we work</h2>
      <p className={p}>Every project starts with your stage, your budget range and your timeline. We send a proposal that fits them, with what we will do, in what order and how we measure it. No hype we cannot back up, no bought followers and no promises about token prices.</p>
      <h2 className={h}>What we will not do</h2>
      <p className={p}>We do not give financial, investment or legal advice, and we do not market projects we believe mislead their community. You stay responsible for your token, its legal status and your claims; we tell you plainly when something we see puts that at risk.</p>
      <h2 className={h}>Who we are</h2>
      <p className={p}>{operatedBy(s)} We work with teams worldwide. Read the <Link className="underline hover:text-red-500" href="/faq">FAQ</Link> and the <Link className="underline hover:text-red-500" href="/guide">client guide</Link>, or <Link className="underline hover:text-red-500" href="/contact">start a project</Link>.</p>
      {team(s).length > 0 && <section aria-labelledby="team" className="space-y-4"><h2 id="team" className={h}>Meet the team</h2>
        {/* no prefetch: only a real visit to a person's page sets the page cookie (proxy.ts) */}
        <ul className="grid gap-4 sm:grid-cols-2">{team(s).map((m) => <li key={m.handle}><Link href={`/p/${m.handle}`} prefetch={false} className="flex items-center gap-4 h-full rounded-xl border border-white/10 bg-white/[0.03] p-4 hover:border-red-600/40">
          {m.photo && <img src={photoUrl(m.handle, m.photo)} alt="" width={64} height={64} loading="lazy" className="size-16 shrink-0 rounded-full object-cover" />}
          <span className="min-w-0"><span className="block font-sans font-bold text-white">{m.name}</span>{m.headline && <span className="block font-mono text-sm text-white/70">{m.headline}</span>}</span></Link></li>)}</ul></section>}
      <CtaBand />
    </InnerPage>
  )
}
