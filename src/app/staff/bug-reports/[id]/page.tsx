import { notFound } from "next/navigation"
import { Notice } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { BugDetail, type Bug } from "@/features/portal/bugs"
import { door } from "@/server/staff-session"

export default async function BugReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const b = await door<Bug>("staff_read", "bug_reports", { id }).catch(() => null)
  if (!b) notFound()
  return (<><Notice q={await searchParams} /><BugDetail b={b} admin={false} back="/staff/bug-reports" shotBase="/staff/bug-reports/shot" /></>)
}
