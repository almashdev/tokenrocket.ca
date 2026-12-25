"use client"
import "@almash/kit/search/search.css"
import { useRouter } from "next/navigation"
import { SiteSearch } from "@almash/kit/search/widget"

const NONE = {}
/** The quick find (kit search): "/" or Ctrl+K. Pages and records come from /api/staff/find, for the signed-in role only. */
export function QuickFind() {
  const router = useRouter()
  return <SiteSearch brand="the staff portal" groups={NONE} indexUrl="/api/staff/find" mineUrl="/api/staff/find" navigate={(h) => router.push(h)}
    placeholder="A page, a name or a number" hint="Type a page (Payments), a client or project name, or a number (TR-1001, an invoice)." />
}
