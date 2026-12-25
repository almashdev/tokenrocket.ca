import Link from "next/link"
import { redirect } from "next/navigation"
import { pagePath, suggestHandle } from "@almash/kit/personal-page/model"
import { verifyName } from "@almash/kit/personal-page/domains"
import { PageForm } from "@/features/personal-page/PageForm"
import { Badge, BTN, BTN_QUIET, Card, Do, Facts, Failed, INPUT, Notice } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { site } from "@/lib/site"
import { door, requireStaff } from "@/server/staff-session"
import type { MyPage } from "@/server/personal-page"

export const metadata = { title: "My page" }

// A person in Sales (or an Admin) writes their own public page: text and services, photo, on or off the site, own domain.
export default async function MyPageEditor({ searchParams }: { searchParams: Q }) {
  if (!["admin", "sales"].includes((await requireStaff()).role)) redirect("/staff")
  const [my, me, s, q] = await Promise.all([door<MyPage>("staff_read", "my_page"), door<{ name: string }>("staff_read", "whoami"), site(), searchParams])
  const p = my.page, back = "/staff/my-page", dom = p?.domain
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">My page</h1>
    <Notice q={q} />
    <p className="text-sm font-mono text-white/70">Your own page on the site, with the enquiry form. An enquiry sent from it is your lead at once.</p>
    {!my.on && <Failed>Personal pages are switched off right now. Ask an Admin.</Failed>}
    {p?.taken_down && <Failed>An Admin took your page down: {p.taken_down_reason}. Change it, then ask them to allow it again.</Failed>}
    {p && <Card title="On the site" action={<Badge tone={p.live ? "ok" : "muted"}>{p.live ? "Published" : "Not published"}</Badge>}>
      <p className="text-sm font-mono text-white/80">{p.live ? "Anyone can open it. What you save shows at once." : "Only you see it. Publish it when it is ready."}</p>
      <div className="flex flex-wrap gap-2">
        {!p.taken_down && <Do name="page_publish" back={back} params={{ live: p.status === "live" ? "off" : "on" }}><button data-bm={p.status === "live" ? "ghost" : "primary"} className={p.status === "live" ? BTN_QUIET : BTN}>{p.status === "live" ? "Take it off the site" : "Publish my page"}</button></Do>}
        {p.live && <Link href={pagePath(p.handle)} prefetch={false} className={BTN_QUIET}>See my page</Link>}
      </div></Card>}
    <Card title="The text">
      <PageForm start={{ handle: p?.handle ?? suggestHandle(me.name), name: p?.name ?? me.name, headline: p?.headline ?? "", bio: p?.bio ?? "" }} services={s.services.map(({ slug, title }) => ({ slug, title }))} picked={p?.items ?? []} limit={my.item_limit} live={p?.status === "live"} /></Card>
    {p && <Card title="Photo">
      {p.photo_key && <img src={`/staff/my-page/photo?v=${p.photo_key.replace(/^.*\//, "")}`} alt="Your photo" width={640} height={640} className="size-32 rounded-xl border border-white/10 object-cover" />}
      <form action="/api/staff/page-photo" method="post" encType="multipart/form-data" className="flex flex-wrap items-end gap-3">
        <label className="block text-sm font-mono text-white/70 min-w-0">Your photo (JPG or PNG, up to 5 MB)<input name="file" type="file" accept="image/jpeg,image/png" required className={`${INPUT} py-2`} /></label>
        <button data-bm="primary" className={BTN}>Save the photo</button></form>
      {p.photo_key && <form action="/api/staff/page-photo" method="post" encType="multipart/form-data"><input type="hidden" name="remove" value="1" /><button data-bm="ghost" className={BTN_QUIET}>Remove the photo</button></form>}</Card>}
    {p && my.own_domain && <Card title="Your own web address" action={dom ? <Badge tone={dom.live ? "ok" : "warm"}>{dom.live ? "Working" : dom.verified ? "Proven" : "Waiting for the records"}</Badge> : undefined}>
      <Do name="page_domain" back={back} className="flex flex-wrap items-end gap-3">
        <label className="block text-sm font-mono text-white/70 min-w-0">Your domain (empty removes it)<input name="p.domain" defaultValue={dom?.name ?? ""} maxLength={253} placeholder="www.example.com" autoCapitalize="none" className={INPUT} /></label>
        <button data-bm="primary" className={BTN}>Save the domain</button></Do>
      {dom && <><p className="text-sm font-mono text-white/80">Add these two records where you bought the domain. We look every few minutes.</p>
        <Facts rows={[["TXT name", verifyName(dom.name)], ["TXT value", dom.token], ["CNAME name", dom.name], ["CNAME value", my.domain_target]]} /></>}</Card>}
  </>)
}
