import Link from "next/link"
import { article, faq, type Node } from "@almash/kit/seo"
import { render } from "@almash/kit/src/guides/markdown.ts"
import "@almash/kit/seo-viz/viz.css"
import { VizFaq } from "@almash/kit/seo-viz"
import { serviceLinks, servicesHeading } from "@/features/site/services"
import { InnerPage, JsonLd } from "@/features/site/inner-shell"
import { coinBySlug } from "@/lib/seo-grid/crypto"
import { allPages, FIXED_PAGES } from "@/lib/pages"
import { SITE, meta, pageGraph } from "@/lib/site-seo"
import type { SiteData } from "@/lib/site-types"
import { PLAYBOOKS, PLAYBOOKS_PATH, TOPICS, datesOf, linked, minutesOf, newestUpdate, playbookBySlug, playbookPath, sourcesOf } from "./index"
import { DISCLAIMER, LIBRARY_LEAD, longDay } from "./words"
import type { Playbook } from "./types"

// REQ-033: the playbook library. A reading page: one column of plain text at about 70 characters a line, the key facts and the
// contents first, every source with its date at the foot. The text is typed data in ./content; the dates come from ./dates.ts.
const chip = "inline-flex items-center min-h-11 px-4 py-2 rounded-full border border-white/10 text-sm font-mono text-white/80 hover:border-red-600/40 hover:text-white"
const Chips = ({ id, title, items }: { id: string; title: string; items: Array<[string, string]> }) => items.length === 0 ? null : (
  <section aria-labelledby={id} className="space-y-3"><h2 id={id} className="text-lg font-sans font-bold text-white">{title}</h2>
    <ul className="flex flex-wrap gap-3">{items.map(([label, href]) => <li key={href}><Link href={href} className={chip}>{label}</Link></li>)}</ul></section>)
export const PlaybookCard = ({ p, level = 3 }: { p: Playbook; level?: 2 | 3 }) => {
  const H = level === 2 ? "h2" : "h3"
  return (
    <Link href={playbookPath(p.slug)} className="group block h-full p-5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-red-600/50">
      <H className="font-sans font-bold text-white group-hover:text-red-400">{p.title}</H>
      <p className="mt-2 text-sm font-sans text-white/70 leading-relaxed">{p.description}</p>
      <p className="mt-3 text-xs font-mono text-white/60">{minutesOf(p)} min read · {p.sources.length} sources</p>
    </Link>)
}

export const libraryMetadata = () => { const i = FIXED_PAGES.find((p) => p.path === PLAYBOOKS_PATH)!; return meta({ title: i.title, description: i.description, path: PLAYBOOKS_PATH, modified: newestUpdate() }) }
export function PlaybookLibrary() {
  const trail = [["Home", "/"], ["Playbooks"]] as const
  return (
    <InnerPage title="Crypto launch and growth playbooks" kicker="Playbooks" crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path: PLAYBOOKS_PATH, trail: trail as never, nodes: [{ "@type": "ItemList", itemListElement: PLAYBOOKS.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.title, url: `${SITE.origin}${playbookPath(p.slug)}` })) } as Node] })} />
      <p className="text-lg text-white/80 font-sans leading-relaxed">{LIBRARY_LEAD}</p>
      {TOPICS.map((t) => (
        <section key={t} aria-labelledby={`t-${t.toLowerCase().replace(/ /g, "-")}`} className="space-y-4">
          <h2 id={`t-${t.toLowerCase().replace(/ /g, "-")}`} className="text-2xl font-sans font-bold text-white">{t}</h2>
          <ul className="grid sm:grid-cols-2 gap-4">{PLAYBOOKS.filter((p) => p.topic === t).map((p) => <li key={p.slug}><PlaybookCard p={p} /></li>)}</ul>
        </section>))}
      <p className="text-sm font-sans text-white/60">{DISCLAIMER} Already a client? The <Link href="/guide" className="underline underline-offset-4 hover:text-white">client guide</Link> explains how a project with us runs.</p>
    </InnerPage>)
}

export const playbookMetadata = (p: Playbook) => { const d = datesOf(p.slug); return meta({ title: p.title, description: p.description, path: playbookPath(p.slug), type: "article", published: d.published, modified: d.updated }) }
export function PlaybookView({ p, s }: { p: Playbook; s: SiteData }) {
  const d = datesOf(p.slug), path = playbookPath(p.slug), sources = sourcesOf(p), known = new Map(allPages(s).map((x) => [x.path, x.label]))
  const trail = [["Home", "/"], ["Playbooks", PLAYBOOKS_PATH], [p.label]] as const
  const contents: Array<[string, string]> = [...p.sections.map((x): [string, string] => [x.id, x.heading]), ["questions", "Questions"], ["sources", "Sources"]]
  return (
    <InnerPage title={p.h1} kicker={p.topic} crumbs={trail.map(([n, h]) => [n, h] as [string, string?])}>
      <JsonLd json={pageGraph({ path, trail: trail as never, nodes: [
        { ...article(SITE, { headline: p.h1, path, description: p.description, image: `/og?title=${encodeURIComponent(p.title)}`, published: d.published, modified: d.updated, author: "TokenRocket" }), author: { "@type": "Organization", "@id": `${SITE.origin}/#organization`, name: "TokenRocket" }, citation: sources.map((x) => x.url) } as Node,
        faq(p.faq.map((q) => ({ question: q.q, answer: q.a })))] })} />
      <div className="pb-lead space-y-3">
        <p className="text-lg text-white/85">{p.lead}</p>
        <p className="text-sm font-mono text-white/60"><time dateTime={d.published}>Published {longDay(d.published)}</time>{d.updated !== d.published && <> · <time dateTime={d.updated}>Updated {longDay(d.updated)}</time></>} · {minutesOf(p)} min read</p>
      </div>
      <div className="grid md:grid-cols-2 gap-4 items-start">
        <section aria-labelledby="facts" className="p-5 rounded-xl border border-red-600/30 bg-red-600/[0.06] space-y-3">
          <h2 id="facts" className="font-sans font-bold text-white">Key facts</h2>
          <dl className="space-y-3 font-sans text-sm">{p.facts.map(([k, v]) => <div key={k}><dt className="text-white/60">{k}</dt><dd className="text-white">{v}</dd></div>)}</dl>
        </section>
        <nav aria-labelledby="contents" className="p-5 rounded-xl border border-white/10 bg-white/[0.03] space-y-2">
          <h2 id="contents" className="font-sans font-bold text-white">On this page</h2>
          <ol className="font-sans text-sm">{contents.map(([id, h]) => <li key={id}><a href={`#${id}`} className="block py-1.5 text-white/75 underline-offset-4 hover:text-white hover:underline">{h}</a></li>)}</ol>
        </nav>
      </div>
      <article className="pb-text space-y-10">
        {p.sections.map((x) => (
          <section key={x.id} aria-labelledby={x.id}>
            <h2 id={x.id}>{x.heading}</h2>
            <div dangerouslySetInnerHTML={{ __html: render(linked(x.md), { idPrefix: x.id }).html }} />
            {x.table && <div className="pb-table"><table><thead><tr>{x.table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
              <tbody>{x.table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => i === 0 ? <th key={i} scope="row">{c}</th> : <td key={i} data-label={x.table!.head[i]}>{c}</td>)}</tr>)}</tbody></table></div>}
          </section>))}
      </article>
      <VizFaq id="questions" items={p.faq.map((q) => ({ question: q.q, answer: q.a }))} title="Questions" />
      <section aria-labelledby="help" className="p-6 rounded-xl border border-white/10 bg-white/[0.03] space-y-4">
        <h2 id="help" className="text-xl font-sans font-bold text-white">Want a second pair of eyes on your plan?</h2>
        <p className="font-sans text-white/75">Tell us the stage, the date if there is one, and a budget range. We reply to every enquiry by email.</p>
        <Link href="/contact" data-track="cta" className="inline-flex items-center min-h-11 px-5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Start a project</Link>
      </section>
      <Chips id="services" title="Services that cover this work" items={p.services.filter((x) => known.has(`/services/${x}`)).map((x) => [known.get(`/services/${x}`)!, `/services/${x}`])} />
      <Chips id="all-services" title={servicesHeading(s.services)} items={serviceLinks(s.services).map((x) => [x.label, x.href])} />
      <Chips id="tools" title="Free tools" items={p.tools.filter((x) => known.has(x)).map((x) => [known.get(x)!, x])} />
      <Chips id="coins" title="Coins" items={p.coins.map((x) => coinBySlug(x)).filter((c) => !!c).map((c) => [`${c!.name} (${c!.symbol})`, `/crypto/${c!.slug}`])} />
      <section aria-labelledby="next" className="space-y-4"><h2 id="next" className="text-2xl font-sans font-bold text-white">Read next</h2>
        <ul className="grid sm:grid-cols-3 gap-4">{p.next.map((n) => playbookBySlug(n)).filter((n) => !!n).map((n) => <li key={n!.slug}><PlaybookCard p={n!} /></li>)}</ul></section>
      <section aria-labelledby="sources" className="space-y-3 scroll-mt-24">
        <h2 id="sources" className="text-lg font-sans font-bold text-white">Sources</h2>
        <ol className="list-decimal pl-6 space-y-2 font-sans text-sm text-white/70">{sources.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noopener" className="underline underline-offset-4 hover:text-white">{x.publisher}: {x.title}</a>. {x.dated ? `Dated ${longDay(x.dated)}. ` : ""}Read {longDay(x.read)}.</li>)}</ol>
        <p className="text-sm font-sans text-white/60">{DISCLAIMER}</p>
      </section>
    </InnerPage>)
}
