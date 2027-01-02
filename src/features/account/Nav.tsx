"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { NAV_LINK, NAV_QUIET } from "./nav-look"

// The client's menu: the page they are on is marked ("Projects" also on a project's own pages).
const PAGES: Array<[string, string]> = [["Projects", "/account"], ["Updates", "/account/updates"], ["Notifications", "/account/notifications"], ["Rewards", "/account/rewards"], ["Profile", "/account/profile"]]
export function AccountLinks() {
  const path = usePathname()
  return PAGES.map(([label, href]) => {
    const on = path === href || (href === "/account" && path.startsWith("/account/projects"))
    return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`${NAV_LINK} ${on ? "bg-red-600 text-white" : NAV_QUIET}`}>{label}</Link>
  })
}
