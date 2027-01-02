import { SortPrefs } from "@almash/kit/list/tools"
import { sortsOf } from "@/server/list-sorts"
import { settle } from "@/lib/settle"
import { StaffGuide } from "@/features/guide-me/Help"
import { Suspense } from "react"
import Link from "next/link"
import { PageSeen } from "@almash/kit/alerts/seen"
import { seeAlerts } from "@/server/actions/alert-seen"
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { Bell } from "lucide-react"
import { gateAllows } from "@almash/kit/learn"
import { learn, LEARN } from "@/features/learn/server"
import type { ReactNode } from "react"
import { door, requireStaff } from "@/server/staff-session"
import { Live } from "./live"
import { QuickFind } from "./find"
import { dailyFor, menuFor, roleName } from "./menu"
import { NavState, PhoneBar, Sidebar } from "./nav"
import { NAV_COOKIE, readOpen } from "./nav-state"
import { BTN, BTN_QUIET, Do } from "./ui"
import { FileTray, ReportBug, SignOutForm } from "@/features/uploads/Uploads"
import { AlertSound, MuteButton } from "@almash/kit/fx"
import { WhatsNew } from "@/features/whats-new/WhatsNew"
import { KeepPlace } from "@almash/kit/ui/keep-place"
import { VoiceEnhancer } from "@almash/kit/dictation/enhancer"
import "@almash/kit/bug-report/bug-report.css"

// One portal for every staff role. What a role sees is decided by the menu list (menu.ts) for the links and by app.door for the data.
export async function PortalShell({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const s = await requireStaff(admin)
  // the academy gate (off unless an Admin turns it on): until their path is passed, only the academy and the guide open
  const path = (await headers()).get("x-pathname") ?? "/staff"
  if (!gateAllows(path, LEARN) && (await learn.gate(s.id).catch(() => null))?.blocked) redirect(LEARN.academy)
  // the alert count beside the menu never takes the portal down (release 46 port: per-section fallbacks)
  const groups = menuFor(s.role), inbox = groups.some((g) => g.items.some((i) => i.href === "/staff/inbox"))
  const [me, alerts, jar, sorts, wait] = await Promise.all([door<{ name: string; role: string; roles?: string[] }>("staff_read", "whoami"),
    settle(door<{ unread: number; site: unknown[] }>("staff_read", "alerts", { limit: 1 }), { unread: 0, site: [] }, "menu alerts"), cookies(), sortsOf(s.id),
    inbox ? settle(door<{ waiting: number }>("staff_read", "inbox_count"), { waiting: 0 }, "menu inbox") : { waiting: 0 }])
  const count = alerts.unread + alerts.site.length
  const brand = <Link href="/staff" className="inline-flex items-center min-h-11 font-sans font-bold text-white whitespace-nowrap">Token<span className="text-red-500">Rocket</span></Link>
  // somebody with a second role (0164) is in one at a time, and switches here
  const other = me.roles?.find((r) => r !== me.role)
  const person = (<>
    {other && <Do name="role_switch" back="/staff" params={{ role: other }} className="mb-2"><button data-bm="ghost" className={`${BTN_QUIET} w-full`}>Switch to {roleName(other)}</button></Do>}
    <div className="flex items-center justify-between gap-3 text-sm font-mono"><span className="min-w-0 break-words text-white/70">{me.name}<span className="block text-xs text-white/60">{me.role}{s.local ? ", local" : ""}</span></span>
      <SignOutForm action="/sso/logout"><button className="min-h-11 text-white/80 hover:text-white underline whitespace-nowrap">Sign out</button></SignOutForm></div></>)
  return (
    <NavState groups={groups} waiting={{ "/staff/inbox": wait.waiting }} saved={readOpen(jar.get(NAV_COOKIE)?.value)}>
      <div className="min-h-dvh lg:pl-60">
        <a href="#page" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-3 focus:rounded-md focus:bg-red-600 focus:text-white focus:text-sm focus:font-sans focus:font-semibold">Skip to the page</a>
        <Sidebar brand={brand} foot={person} />
        <header className="sticky top-0 z-20 print:hidden border-b border-white/10 bg-[#020408]">
          <div data-testid="portal-top" className="max-w-7xl mx-auto pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:px-8 flex items-center gap-2 h-14">
            <div className="lg:hidden min-w-0 mr-auto">{brand}</div>
            <div className="lg:mr-auto"><QuickFind /></div>
            <StaffGuide role={s.role} />
            <Link href="/staff/alerts" className="relative inline-flex items-center justify-center gap-2 min-w-11 min-h-11 px-2 rounded-md text-sm font-mono text-white/80 hover:text-white hover:bg-white/5" aria-label={count ? `Alerts, ${count} waiting` : "Alerts"}>
              <Bell size={18} aria-hidden="true" /><span className="hidden sm:inline">Alerts</span>{count > 0 && <span data-testid="alert-count" className="absolute -top-0.5 right-0 sm:static px-1.5 rounded-full bg-red-700 text-white text-xs">{count > 99 ? "99+" : count}</span>}</Link>
            <AlertSound count={count} />
          </div>
        </header>
        <main id="page" tabIndex={-1} className="max-w-7xl mx-auto px-4 lg:px-8 py-6 space-y-6 outline-none"><SortPrefs saved={sorts}>{children}</SortPrefs></main>
        <KeepPlace />
        <VoiceEnhancer buttonClass={BTN_QUIET} />
        {/* What's new, the sound switch and Report a bug end every page, in the flow so they never cover a button; on a phone the bar below has its own room */}
        <footer className="max-w-7xl mx-auto px-4 lg:px-8 pb-6 max-lg:pb-[calc(5.5rem+env(safe-area-inset-bottom))] print:hidden flex flex-wrap items-center justify-end gap-3">
          <WhatsNew /><MuteButton /><ReportBug portal={admin ? "admin" : "staff"} buttonClass={`${BTN_QUIET} gap-2 [&_svg]:size-5`} primaryClass={BTN} /></footer>
        <Suspense fallback={null}><PageSeen seen={seeAlerts} unread={alerts.unread} /></Suspense>
        <FileTray user={s.id} />
        <PhoneBar daily={dailyFor(s.role)} foot={person} />
        <Live topics={["leads", "todos", "alerts", "enquiries", "visitors", "activity", "projects", "proposals", "payments", "pages", "messages"]} />
      </div>
    </NavState>)
}
