"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { Bell, ChevronDown, CircleCheck, FolderKanban, Home, ListTodo, Menu, MessageSquare, Users, Wallet, X } from "lucide-react"
import { currentHref, type MenuGroup, type MenuItem } from "./menu"
import { NAV_COOKIE, writeOpen } from "./nav-state"

// The portal's menu (REQ-028): groups in a sidebar from 1024 px, the same groups in a sheet on a phone, and the role's four
// daily pages in a bar at the bottom. Which groups are open is kept in a cookie, so the server draws them right first time.
type Open = Record<string, boolean>
const State = createContext<{ groups: MenuGroup[]; current: string | null; isOpen: (g: MenuGroup) => boolean; toggle: (g: MenuGroup) => void; waiting: Record<string, number> } | null>(null)
/** How many wait behind a menu line, as a number beside its word. */
const Waiting = ({ n, className }: { n?: number; className: string }) => (n ? <span data-testid="menu-count" className={`${className} px-1.5 rounded-full bg-red-700 text-white text-xs`}><span aria-hidden="true">{n > 99 ? "99+" : n}</span><span className="sr-only">, {n} waiting</span></span> : null)
const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400"

export function NavState({ groups, saved, waiting = {}, children }: { groups: MenuGroup[]; saved: Open; waiting?: Record<string, number>; children: ReactNode }) {
  const current = currentHref(usePathname() ?? "", groups.flatMap((g) => g.items.map((i) => i.href)))
  const [open, setOpen] = useState<Open>(saved)
  const isOpen = (g: MenuGroup) => open[g.id] ?? (g.id === "today" || g.items.some((i) => i.href === current))
  const toggle = (g: MenuGroup) => {
    const next = { ...open, [g.id]: !isOpen(g) }
    setOpen(next)
    document.cookie = `${NAV_COOKIE}=${writeOpen(next)}; path=/; max-age=31536000; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`
  }
  return <State.Provider value={{ groups, current, isOpen, toggle, waiting }}>{children}</State.Provider>
}

function Groups({ id, onPick }: { id: string; onPick?: () => void }) {
  const s = useContext(State)!
  return (
    <nav aria-label="Portal" className="space-y-1">{s.groups.map((g) => {
      const open = s.isOpen(g), here = g.items.some((i) => i.href === s.current)
      return (
        <div key={g.id}>
          <button type="button" aria-expanded={open} aria-controls={`${id}-${g.id}`} onClick={() => s.toggle(g)} className={`w-full flex items-center justify-between min-h-11 lg:min-h-9 px-3 rounded-md text-xs font-sans font-bold uppercase tracking-wider hover:bg-white/5 ${here && !open ? "text-white" : "text-white/60"} ${FOCUS}`}>
            <span>{g.label}{here && !open ? <span className="sr-only"> (you are here)</span> : null}</span><ChevronDown size={14} aria-hidden="true" className={open ? "" : "-rotate-90"} /></button>
          <ul id={`${id}-${g.id}`} hidden={!open} className="pb-2">{g.items.map((i) => (
            <li key={i.href}><Link href={i.href} prefetch={false} onClick={onPick} aria-current={i.href === s.current ? "page" : undefined}
              className={`flex items-center min-h-11 lg:min-h-9 px-3 rounded-md border-l-2 text-sm font-sans font-medium ${i.href === s.current ? "border-red-500 bg-white/10 text-white" : "border-transparent text-white/75 hover:text-white hover:bg-white/5"} ${FOCUS}`}>{i.label}<Waiting n={s.waiting[i.href]} className="ml-auto" /></Link></li>))}</ul>
        </div>)
    })}</nav>)
}

export function Sidebar({ brand, foot }: { brand: ReactNode; foot: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  // the current line is in view when the page opens
  useEffect(() => { const el = box.current?.querySelector('[aria-current="page"]') as HTMLElement | null; if (el && box.current && el.offsetTop > box.current.clientHeight - 60) box.current.scrollTop = el.offsetTop - box.current.clientHeight / 2 }, [])
  return (
    <aside className="hidden lg:flex print:hidden fixed inset-y-0 left-0 z-30 w-60 flex-col border-r border-white/10 bg-[#05070d]">
      <div className="px-6 h-14 flex items-center shrink-0">{brand}</div>
      <div ref={box} className="relative flex-1 overflow-y-auto px-3 pb-4"><Groups id="side" /></div>
      <div className="shrink-0 border-t border-white/10 px-6 py-3">{foot}</div>
    </aside>)
}

const ICONS: Record<string, typeof Home> = { "/staff": Home, "/staff/leads": Users, "/staff/projects": FolderKanban, "/staff/money": Wallet, "/staff/unanswered": Bell, "/staff/inbox": MessageSquare, "/staff/tasks": ListTodo, "/staff/payments": Wallet, "/staff/approvals": CircleCheck }

/** A phone's bottom bar: the daily pages and Menu, which opens every group in a sheet (a native modal: Tab stays inside, Escape closes it). */
export function PhoneBar({ daily, foot }: { daily: MenuItem[]; foot: ReactNode }) {
  const s = useContext(State)!, path = usePathname()
  const sheet = useRef<HTMLDialogElement>(null)
  const close = () => sheet.current?.close()
  useEffect(() => { sheet.current?.close() }, [path])
  const cell = (on: boolean) => `flex flex-col items-center justify-center gap-0.5 min-h-14 min-w-0 text-xs font-sans font-medium ${on ? "text-white" : "text-white/70"} ${FOCUS}`
  const onBar = daily.some((i) => i.href === s.current)
  return (<>
    <nav aria-label="Daily pages" data-testid="phone-bar" className="lg:hidden print:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 border-t border-white/10 bg-[#05070d] pb-[env(safe-area-inset-bottom)]">
      {daily.map((i) => { const Icon = ICONS[i.href] ?? Home, on = i.href === s.current
        return <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={`relative ${cell(on)}`}><Icon size={20} aria-hidden="true" className={on ? "text-red-400" : ""} /><span className="max-w-full truncate max-[359px]:text-[0.6875rem] max-[359px]:tracking-tighter">{i.label}</span><Waiting n={s.waiting[i.href]} className="absolute top-1 left-1/2 ml-1.5" /></Link> })}
      <button type="button" aria-haspopup="dialog" data-testid="portal-menu" onClick={() => sheet.current?.showModal()} className={cell(!onBar)}><Menu size={20} aria-hidden="true" className={onBar ? "" : "text-red-400"} /><span>Menu</span></button>
    </nav>
    <dialog ref={sheet} aria-label="Menu" data-testid="portal-sheet" onClick={(e) => { if (e.target === sheet.current) close() }}
      className="lg:hidden m-0 mt-auto w-full max-w-none max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-2xl border-t border-white/15 bg-[#0a0d16] text-white p-0 backdrop:bg-black/70">
      <div className="px-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[#0a0d16] pl-3 py-2"><h2 className="text-lg font-bold">Menu</h2>
          <button type="button" onClick={close} aria-label="Close the menu" className={`inline-grid place-items-center size-11 rounded-md hover:bg-white/5 ${FOCUS}`}><X size={20} aria-hidden="true" /></button></div>
        <Groups id="sheet" onPick={close} />
        <div className="border-t border-white/10 mt-2 pt-3 px-3">{foot}</div>
      </div>
    </dialog>
  </>)
}
