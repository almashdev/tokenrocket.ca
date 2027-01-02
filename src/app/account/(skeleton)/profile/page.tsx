import { stop } from '@almash/kit/time';
import { Act, BOX, BTN, BTN_QUIET, H1, H2, INPUT, Said } from "@/features/account/ui"
import { COUNTRY_CHOICES } from "@/lib/countries"
import { longWhen } from "@/lib/dates"
import { deleteAsk, signOutEverywhere } from "@/server/actions/client"
import { deleteState } from "@/server/mobile-views/account-delete"
import { requireClient } from "@/server/client-session"

export default async function Profile({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const c = await requireClient("/account/profile")
  const [q, d] = await Promise.all([searchParams, deleteState(c)])
  return (<>
    <h1 className={H1}>Profile</h1>
    <Said q={q} />
    <section className={BOX} aria-labelledby="who"><h2 id="who" className={H2}>Your details</h2>
      <p className="font-mono text-sm text-white/80">{c.name}, {c.email}. To change the name or email on a signed statement of work, write to us on your project page.</p>
      <Act kind="profile" back="/account/profile" className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 font-mono text-sm text-white/80"><span>Country</span><select name="country" defaultValue={c.country ?? ""} autoComplete="country" className={INPUT}><option value="">Choose a country</option>{COUNTRY_CHOICES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
        <label className="space-y-1 font-mono text-sm text-white/80"><span>Company</span><input name="company" defaultValue={c.company ?? ""} className={INPUT} /></label>
        <label className="space-y-1 font-mono text-sm text-white/80"><span>Second contact name</span><input name="second_name" defaultValue={c.second_name ?? ""} className={INPUT} /></label>
        <label className="space-y-1 font-mono text-sm text-white/80"><span>Second contact email</span><input name="second_email" type="email" defaultValue={c.second_email ?? ""} className={INPUT} /></label>
        <div className="sm:col-span-2"><button data-bm="primary" className={BTN}>Save profile</button></div>
      </Act>
    </section>
    <section className={BOX} aria-labelledby="out"><h2 id="out" className={H2}>Sign out everywhere</h2>
      <p className="font-mono text-sm text-white/80">Lost a phone, or used a shared computer? This signs you out on every device, here too. You sign in again with a new emailed link.</p>
      <form action={signOutEverywhere}><button data-bm="ghost" className={BTN_QUIET}>Sign out on every device</button></form>
    </section>
    <section className={BOX} aria-labelledby="del"><h2 id="del" className={H2}>Delete my account</h2>
      <p className="font-mono text-sm text-white/80">We delete your account with your email address, phone, contacts, sign-in, choices and the files you sent us. The law requires us to keep invoices, payments and signed statements of work. This cannot be undone.</p>
      {d.blocker ? <p role="status" className="rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-3 font-mono text-sm text-amber-100">{d.blocker}</p> : <>
        {d.sent_at && <p role="status" className="font-mono text-sm text-emerald-200">We emailed a link to {d.email} on {stop(longWhen(d.sent_at))} Open it to delete the account. It works once, for {d.minutes} minutes.</p>}
        <form action={deleteAsk} className="space-y-2">
          <label className="block space-y-1 font-mono text-sm text-white/80"><span>Type DELETE to confirm</span><input name="typed" required autoComplete="off" pattern="DELETE" className={INPUT} /></label>
          <button data-bm="ghost" className={BTN_QUIET}>{d.sent_at ? "Email me a new link" : "Email me the link to delete"}</button>
        </form></>}
    </section>
  </>)
}
