import type { Metadata } from "next"
import type { ReactNode } from "react"
import { PortalShell } from "@/features/portal/shell"

export const metadata: Metadata = { title: "Staff | TokenRocket", robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"
export default function Layout({ children }: { children: ReactNode }) { return <PortalShell>{children}</PortalShell> }
