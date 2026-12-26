import Link from "next/link"
import { rpc } from "@/lib/db/repo"
import { Card, Empty, FindIn } from "@/features/portal/ui"
import { EmailRules, SettingsForm, type EmailRule } from "@/features/portal/settings-form"
import { findSettings, MY_EMAILS, SECTIONS, sectionsOf, type SettingRow } from "@/features/portal/settings-model"
import { door, requireStaff } from "@/server/staff-session"

type Asked = Promise<{ section?: string; q?: string }>
export async function generateMetadata({ searchParams }: { searchParams: Asked }) {
  const { section } = await searchParams, s = [...SECTIONS, MY_EMAILS].find((x) => x.id === section)
  return { title: s ? `Settings: ${s.title}` : "Settings" }
}

const at = (id: string) => `/admin/settings?section=${encodeURIComponent(id)}`
// Everything an Admin may change without a deploy, a section at a time (?section=), with a search over all of it (?q=).
export default async function Settings({ searchParams }: { searchParams: Asked }) {
  const me = await requireStaff(true)
  const [r, emails, sp] = await Promise.all([door<{ rows: SettingRow[] }>("admin_read", "settings"), rpc<EmailRule[]>("admin_email_rules_read", { p_by: me.id }), searchParams])
  const sections = sectionsOf(r.rows), all = [...sections, MY_EMAILS]
  const q = String(sp.q ?? "").trim().slice(0, 60), open = q ? undefined : all.find((s) => s.id === sp.section), found = findSettings(sections, q)
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Settings{open ? `: ${open.title}` : ""}</h1>
    <FindIn action="/admin/settings" q={q} label="Find a setting" />
    {q ? <Card title={`${found.length} ${found.length === 1 ? "setting" : "settings"} for "${q}"`}>
      {found.length ? <ul className="divide-y divide-white/10">{found.map(({ section, field }) => <li key={field.key}><Link href={`${at(section.id)}#s-${field.key}`} className="block py-3 hover:bg-white/5">
        <span className="font-sans font-semibold text-white underline">{field.label}</span><span className="block text-xs font-mono text-white/60">{section.title}{field.help ? `. ${field.help}` : ""}</span></Link></li>)}</ul>
        : <Empty>No setting matches. Try one word, such as deposit, reply or digest.</Empty>}</Card>
    : open ? <div className="grid lg:grid-cols-[13rem_minmax(0,1fr)] gap-6 items-start">
      <nav aria-label="Settings sections" className="lg:sticky lg:top-20 max-lg:hidden"><ul>{all.map((s) => <li key={s.id}><Link href={at(s.id)} aria-current={s.id === open.id ? "page" : undefined}
        className={`flex items-center min-h-10 px-3 rounded-md text-sm font-sans ${s.id === open.id ? "bg-white/10 text-white font-semibold" : "text-white/75 hover:text-white hover:bg-white/5"}`}>{s.title}</Link></li>)}</ul></nav>
      <div className="space-y-4 min-w-0"><p className="lg:hidden"><Link href="/admin/settings" className="inline-flex items-center min-h-11 text-sm font-mono underline text-white/80">All sections</Link></p>
        <Card><p className="text-sm font-mono text-white/70">{open.about}</p>
          {"fields" in open ? <SettingsForm key={open.id} fields={(open as (typeof sections)[number]).fields} /> : emails.length ? <EmailRules rows={emails} /> : <Empty>No staff email has been sent yet, so there is nothing to choose.</Empty>}</Card></div>
    </div>
    : <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{all.map((s) => <li key={s.id}><Link href={at(s.id)} className="block h-full rounded-xl border border-white/10 bg-white/[0.02] p-4 hover:border-red-600/40">
      <span className="block font-sans font-bold text-white">{s.title}</span><span className="block mt-1 text-sm font-mono text-white/70">{s.about}</span></Link></li>)}</ul>}
  </>)
}
