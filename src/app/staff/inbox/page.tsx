import Link from "next/link"
import { Inbox } from "@/features/inbox/Inbox"
import { door, requireStaff } from "@/server/staff-session"

export const metadata = { title: "Inbox" }

// One inbox (0156, kit inbox): website chat, email, forms and the messages on projects, one conversation a person. Who waits comes first.
export default async function InboxPage() {
  const [{ role }] = await Promise.all([requireStaff(), door("staff_read", "inbox_count")])   // a role without an inbox reads that this page is not theirs
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Inbox</h1>
    <Inbox />
    {(role === "admin" || role === "sales") && <p className="text-sm font-mono"><Link href="/staff/leads?tab=aside" className="inline-flex items-center min-h-11 underline text-white/80">Was a customer set aside by mistake?</Link></p>}
  </>)
}
