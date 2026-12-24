import { settle } from "@/lib/settle"
import { StaffGuide } from "@/features/guide-me/Help"
import Link from "next/link"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { gateAllows } from "@almash/kit/learn"
import { learn, LEARN } from "@/features/learn/server"
import type { ReactNode } from "react"
import { door, requireStaff } from "@/server/staff-session"
import { Live } from "./live"
import { AlertSound, MuteButton } from "@almash/kit/fx"
import "@almash/kit/fx/motion.css"
import { WhatsNew } from "@/features/whats-new/WhatsNew"
import { BugReportButton } from "@almash/kit/bug-report/button"
import { VoiceEnhancer } from "@almash/kit/dictation/enhancer"
import "@almash/kit/bug-report/bug-report.css"

const BTN_CLASS = "inline-flex items-center justify-center min-h-10 px-4 rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-sans font-semibold"
const BTN_QUIET_CLASS = "inline-flex items-center justify-center min-h-10 px-4 rounded-md border border-white/20 bg-[#020408] text-white text-sm font-sans font-semibold hover:bg-white/5"
const STAFF_NAV: Array<[string, string, string[]]> = [["Today", "/staff", []], ["Leads", "/staff/leads", ["admin", "sales"]], ["Tasks", "/staff/tasks", []], ["Unanswered", "/staff/unanswered", []], ["Messages", "/staff/messages", ["admin", "delivery", "sales"]], ["Live now", "/staff/live", []], ["Enquiries", "/staff/enquiries", []], ["Projects", "/staff/projects", []], ["Results reports", "/staff/client-reports", []], ["Data checks", "/staff/data-checks", []], ["Money", "/staff/money", ["admin", "finance"]], ["Payments", "/staff/payments", ["admin", "finance"]], ["Accounting", "/staff/accounting", ["admin", "finance"]], ["Approvals", "/staff/approvals", ["admin", "finance"]], ["Reviews", "/staff/reviews", ["admin", "sales", "delivery"]], ["Case studies", "/staff/case-studies", ["admin", "sales", "delivery"]], ["Referrals", "/staff/referrals", ["admin", "sales", "finance"]], ["Reports", "/staff/reports", ["admin", "sales", "finance"]], ["Visitors", "/staff/visitors", ["admin", "sales"]], ["Social", "/staff/social", ["admin", "sales"]], ["Lead origins", "/staff/leads/origins", ["admin", "sales"]], ["Alerts", "/staff/alerts", []], ["Live chat", "/staff/chat", ["admin", "sales"]], ["Bug reports", "/staff/bug-reports", []], ["Activity", "/staff/activity", []], ["Notifications", "/staff/notifications", []], ["Guide", "/staff/guide", []], ["Academy", "/staff/academy", []]]
const ADMIN_NAV: Array<[string, string]> = [["Settings", "/admin/settings"], ["Prices", "/admin/prices"], ["Wallets", "/admin/wallets"], ["Statement of work", "/admin/sow"], ["Company documents", "/admin/company-documents"], ["Clients", "/admin/clients"], ["SEO", "/admin/seo"], ["Search pages", "/admin/seo/pages"], ["Redirects", "/admin/redirects"], ["Alert rules", "/admin/alerts"], ["KPIs", "/admin/kpis"], ["Results stats", "/admin/stats"], ["Emails", "/admin/emails"], ["Team", "/admin/team"], ["Bug reports", "/admin/bug-reports"], ["Audit", "/admin/audit"], ["Site health", "/admin/health"], ["Self-healing", "/admin/self-healing"], ["Reply channels", "/admin/reply-channels"], ["Lens", "/admin/lens"], ["Academy setup", "/admin/academy"], ["Investor deck", "/admin/deck"], ["Investors", "/admin/investors"]]

// One portal for every staff role. What a role sees is decided here for the menu and by app.door for the data.
export async function PortalShell({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const s = await requireStaff(admin)
  // the academy gate (off unless an Admin turns it on): until their path is passed, only the academy and the guide open
  const path = (await headers()).get("x-pathname") ?? "/staff"
  if (!gateAllows(path, LEARN) && (await learn.gate(s.id).catch(() => null))?.blocked) redirect(LEARN.academy)
  const me = await door<{ name: string; role: string }>("staff_read", "whoami")
  // the alert count beside the menu never takes the portal down (release 46 port: per-section fallbacks)
  const alerts = await settle(door<{ unread: number; site: unknown[] }>("staff_read", "alerts", { limit: 1 }), { unread: 0, site: [] }, "menu alerts")
  const link = "px-3 py-2 rounded-md text-sm font-sans font-semibold text-white/70 hover:text-white hover:bg-white/5 whitespace-nowrap"
  return (
    <div className="min-h-screen">
      <header className="relative sm:sticky top-0 z-30 border-b border-white/10 bg-[#020408]/95 backdrop-blur">
        <div data-testid="portal-top" className="max-w-7xl mx-auto px-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] flex flex-wrap items-center gap-x-4 gap-y-1 min-h-14 py-2">
          <Link href="/staff" className="font-sans font-bold text-white min-w-0">Token<span className="text-red-500">Rocket</span> <span className="text-white/40 font-mono text-xs">staff</span></Link>
          <div className="flex-1" />
          <Link href="/staff/alerts" className="text-sm font-mono text-white/70 hover:text-white" aria-label={`Alerts, ${alerts.unread} unread`}>Alerts{alerts.unread + alerts.site.length > 0 && <span className="ml-1 px-1.5 rounded-full bg-red-600 text-white text-xs">{alerts.unread + alerts.site.length}</span>}</Link>
          <span className="hidden sm:inline text-sm font-mono text-white/50">{me.name} ({me.role}{s.local ? ", local" : ""})</span>
          <StaffGuide role={s.role} />
          <MuteButton />
          <AlertSound count={alerts.unread + alerts.site.length} />
          <WhatsNew />
          <form method="post" action="/sso/logout"><button className="text-sm font-mono text-white/70 hover:text-white underline">Sign out</button></form>
        </div>
        <nav aria-label="Portal" className="max-w-7xl mx-auto px-2 flex flex-wrap gap-1 pb-2">
          {STAFF_NAV.filter(([, , roles]) => !roles.length || roles.includes(s.role)).map(([label, href]) => <Link key={href} href={href} className={link}>{label}</Link>)}
          {s.role === "admin" && ADMIN_NAV.map(([label, href]) => <Link key={href} href={href} className={link}>{label}</Link>)}
        </nav>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">{children}</main>
      <VoiceEnhancer buttonClass={BTN_QUIET_CLASS} />
      {/* Report a problem sits at the end of every page, in the flow so it never covers a button (the kit button opens the form and sends to /api/bug-report) */}
      <footer className="max-w-7xl mx-auto px-4 pb-6 flex justify-end"><BugReportButton portal={admin ? "admin" : "staff"} mineHref="/staff/bug-reports" buttonClass={BTN_QUIET_CLASS} primaryClass={BTN_CLASS} /></footer>
      <Live topics={["leads", "todos", "alerts", "enquiries", "visitors", "activity", "projects", "proposals", "payments"]} />
    </div>)
}
