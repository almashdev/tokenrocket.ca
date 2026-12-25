import Link from "next/link"
import { BTN, BTN_QUIET } from "./ui"

/** A portal page that is not there, or that this person may not open: said inside the portal, so the menu stays. */
export const PortalNotFound = () => (
  <div className="max-w-xl space-y-4 py-6">
    <h1 className="text-2xl font-sans font-extrabold text-white">You cannot open this page</h1>
    <p className="text-sm font-mono text-white/70">It may belong to a colleague, or it is not there any more. An Admin can give a lead to you.</p>
    <div className="flex flex-wrap gap-3"><Link href="/staff" className={BTN}>Go to Today</Link><Link href="/staff/unanswered" className={BTN_QUIET}>See who waits for an answer</Link></div>
  </div>)
