import type { EntityFacts } from "@almash/kit/seo"
import { isoDay } from "@almash/kit/time"
import { FIXED_PAGES, teamPages, workPages } from "./pages"
import { TOOLS } from "@/features/tools/plan"
import { PLAYBOOKS, playbookPath } from "@/features/playbooks"
import { ORG_DESCRIPTION, SITE } from "./site-seo"
import { options, setting, type SiteData } from "./site-types"

export function facts(s: SiteData): EntityFacts {
  return {
    name: "TokenRocket", url: SITE.origin, summary: `${ORG_DESCRIPTION} ${setting(s, "compliance.footer_note")}`, email: setting(s, "contact.desk_email") || null,
    serviceArea: "Worldwide, except regions on the sanctions lists we follow", updated: s.content_at ? isoDay(s.content_at) : null,
    sections: [
      { title: "Services", links: s.services.map((v) => ({ name: v.title, path: `/services/${v.slug}`, note: v.summary })) },
      { title: "Free tools", links: TOOLS.map((t) => ({ name: t.name, path: `/tools/${t.slug}`, note: t.blurb })) },
      { title: "Playbooks", links: PLAYBOOKS.map((p) => ({ name: p.title, path: playbookPath(p.slug), note: p.description })) },
      { title: "Pages", links: FIXED_PAGES.filter((p) => p.path !== "/" && !p.path.startsWith("/tools/")).map((p) => ({ name: p.label, path: p.path })) },
      ...(workPages(s).length ? [{ title: "Client work", links: workPages(s).map((p) => ({ name: p.label, path: p.path, note: p.description })) }] : []),
      ...(teamPages(s).length ? [{ title: "Our team", links: teamPages(s).map((p) => ({ name: p.label, path: p.path, note: p.description })) }] : [])
    ],
    facts: [["Budget ranges on the enquiry form (USD)", options(s, "form.budget_bands").map((b) => b.label).join(", ")], ["Reply time", setting(s, "contact.reply_promise")], ["What we do not do", "We do not sell tokens and we make no statement about token prices, listings or returns."]],
    faq: s.services.flatMap((v) => v.faq.slice(0, 2).map((f) => ({ question: f.q, answer: f.a })))
  }
}
