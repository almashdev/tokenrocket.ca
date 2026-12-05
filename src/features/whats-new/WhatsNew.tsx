import { pickRelease } from "@almash/kit/whatsnew"
import { WhatsNew as Popup } from "@almash/kit/whatsnew/widget"
import "@almash/kit/whatsnew/whatsnew.css"
import { door } from "@/server/staff-session"
import { markReleaseSeen } from "@/server/actions/whats-new"
import { STAFF_NOTES } from "./notes"

// The "What's new" link in the portal header; the pop-up opens by itself once after a release this person has not seen.
export async function WhatsNew() {
  const r = await door<{ seen: string[] }>("staff_read", "release_seen").catch(() => null)
  const pick = r ? pickRelease(STAFF_NOTES, r.seen) : null
  if (!pick) return null
  return <Popup {...pick.latest} autoOpen={pick.autoOpen} onSeen={markReleaseSeen} className="px-3 py-2 min-h-10 rounded-md border border-white/20 text-sm font-sans font-semibold text-white/70 hover:text-white hover:bg-white/5" />
}
