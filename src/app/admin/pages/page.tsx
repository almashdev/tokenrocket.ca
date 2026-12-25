import { pagePath } from "@almash/kit/personal-page/model"
import { Badge, BTN_QUIET, Card, Do, Empty, Facts, INPUT, Notice, when } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { FULL_PAGE, pageState, type PageRow } from "@/features/personal-page/admin"
import { door } from "@/server/staff-session"

export const metadata = { title: "Personal pages" }

// Every person's public page: take one down with a reason, allow it again, and give or end the full page.
export default async function PersonalPages({ searchParams }: { searchParams: Q }) {
  const [r, q] = await Promise.all([door<{ rows: PageRow[] }>("admin_read", "pages"), searchParams])
  const back = "/admin/pages", field = "block text-sm font-mono text-white/70 min-w-0"
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Personal pages</h1>
    <Notice q={q} />
    <p className="text-sm font-mono text-white/70">People in Sales write their own page under My page. {FULL_PAGE}</p>
    {!r.rows.length && <Card><Empty>Nobody has written a page yet.</Empty></Card>}
    {r.rows.map((x) => { const st = pageState(x); return (
      <Card key={x.subject} title={x.name} action={<Badge tone={st.tone}>{st.text}</Badge>}>
        <Facts rows={[["Person", x.staff], ["Address", x.live ? <a key="a" href={pagePath(x.handle)} className="underline">{pagePath(x.handle)}</a> : pagePath(x.handle)], ["Reason", x.taken_down ? x.reason : null], ["Enquiries from it", x.leads],
          ["Full page", x.full ? (x.until ? `Until ${when(x.until)}` : "Yes, with no end date") : "No"], ["Own domain", x.domain ? `${x.domain}${x.domain_live ? "" : " (not working yet)"}` : null], ["Changed", when(x.updated_at)]]} />
        <div className="flex flex-wrap items-end gap-3">
          {x.taken_down ? <Do admin name="page_takedown" back={back} params={{ handle: x.handle, on: "false" }}><button data-bm="ghost" className={BTN_QUIET}>Allow it again</button></Do>
            : <Do admin name="page_takedown" back={back} params={{ handle: x.handle, on: "true" }} className="flex flex-wrap items-end gap-3"><label className={field}>Reason (the person reads it)<input name="p.reason" required minLength={3} maxLength={300} className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>Take it down</button></Do>}
        </div>
        {x.full ? <Do admin name="plan_grant_end" back={back} params={{ subject: x.subject }}><button data-bm="ghost" className={BTN_QUIET}>End the full page</button></Do>
          : <Do admin name="plan_grant" back={back} params={{ subject: x.subject }} className="flex flex-wrap items-end gap-3"><label className={field}>Until (empty: no end)<input name="p.until" type="date" className={`${INPUT} [color-scheme:dark]`} /></label><label className={field}>Note (optional)<input name="p.note" maxLength={300} className={INPUT} /></label><button data-bm="ghost" className={BTN_QUIET}>Give the full page</button></Do>}
      </Card>) })}
  </>)
}
