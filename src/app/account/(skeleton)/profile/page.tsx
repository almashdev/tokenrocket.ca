import { Act, BOX, BTN, BTN_QUIET, H1, H2, INPUT, Said } from "@/features/account/ui"
import { longDate } from "@/lib/money"
import { requireClient } from "@/server/client-session"

export default async function Profile({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const c = await requireClient("/account/profile")
  const q = await searchParams
  return (<>
    <h1 className={H1}>Profile</h1>
    <Said q={q} />
    <section className={BOX} aria-labelledby="who"><h2 id="who" className={H2}>Your details</h2>
      <p className="font-mono text-sm text-white/80">{c.name}, {c.email}. To change the name or email on a signed statement of work, write to us on your project page.</p>
      <Act kind="profile" back="/account/profile" className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 font-mono text-sm text-white/80"><span>Country (two letters, for example CA or US)</span><input name="country" defaultValue={c.country ?? ""} maxLength={2} pattern="[A-Za-z]{2}" className={INPUT} /></label>
        <label className="space-y-1 font-mono text-sm text-white/80"><span>Company</span><input name="company" defaultValue={c.company ?? ""} className={INPUT} /></label>
        <label className="space-y-1 font-mono text-sm text-white/80"><span>Second contact name</span><input name="second_name" defaultValue={c.second_name ?? ""} className={INPUT} /></label>
        <label className="space-y-1 font-mono text-sm text-white/80"><span>Second contact email</span><input name="second_email" type="email" defaultValue={c.second_email ?? ""} className={INPUT} /></label>
        <div className="sm:col-span-2"><button data-bm="primary" className={BTN}>Save profile</button></div>
      </Act>
    </section>
    <section className={BOX} aria-labelledby="del"><h2 id="del" className={H2}>Close my account</h2>
      {c.delete_asked_at ? <p className="font-mono text-sm text-white/80">You asked on {longDate(c.delete_asked_at)}. We close it and confirm by email.</p> : <>
        <p className="font-mono text-sm text-white/80">We close the account and remove what the law lets us remove. Invoices and signed statements of work are kept as business records. A project in progress is finished or cancelled first.</p>
        <Act kind="delete" back="/account/profile"><button data-bm="ghost" className={BTN_QUIET}>Ask to close my account</button></Act></>}
    </section>
  </>)
}
