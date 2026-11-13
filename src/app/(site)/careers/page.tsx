import type { Metadata } from "next"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { applyLink } from "@/features/careers/feed"
import { pageInfo } from "@/lib/pages"
import { setting, site } from "@/lib/site"
import { meta, pageGraph } from "@/lib/site-seo"
import { openRoles } from "@/server/careers"

const info = pageInfo("/careers")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/careers" })

// Roles come from the central Almash feed; applications happen there. Nothing about applicants is stored on this site.
export default async function Careers() {
  const s = await site()
  const { roles, reachable } = await openRoles()
  const apply = setting(s, "careers.apply_url") || "https://almash.ca/careers"
  const central = apply.replace(/\/apply$/, "")
  return (
    <InnerPage title="Work With TokenRocket" kicker="Careers" crumbs={[["Home", "/"], ["Careers"]]}>
      <JsonLd json={pageGraph({ path: "/careers", trail: [["Home", "/"], ["Careers"]] })} />
      <p className="text-white/70 font-mono leading-relaxed max-w-2xl">We are a crypto-native team that plans launches, grows communities and runs campaigns for Web3 projects. Open roles are listed below. Applications are handled on the central Almash careers page, with the role already selected.</p>
      {roles.length > 0 ? (
        <ul className="space-y-4">{roles.map((r) => (
          <li key={r.id} className="p-6 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1"><h2 className="text-lg font-sans font-bold text-white">{r.title}</h2><p className="text-sm text-white/50 font-mono">{[r.location, r.type].filter(Boolean).join(" · ")}</p>{r.summary && <p className="text-sm text-white/60 font-mono mt-2">{r.summary}</p>}</div>
            <a href={applyLink(apply, r.id)} className="inline-flex items-center justify-center min-h-11 px-5 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold" data-track="cta">Apply for {r.title}</a>
          </li>))}</ul>
      ) : (
        <div className="p-6 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
          <h2 className="text-lg font-sans font-bold text-white">{reachable ? "No open roles right now" : "Roles are listed on the central careers page"}</h2>
          <p className="text-sm text-white/60 font-mono">{reachable ? "New roles appear here as soon as they open." : "We could not load the list just now."} You can see every open role on the <a href={central} className="underline hover:text-red-500">Almash careers page</a>.</p>
        </div>)}
    </InnerPage>
  )
}
