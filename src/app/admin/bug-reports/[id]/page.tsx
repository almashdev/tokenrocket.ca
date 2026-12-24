import { cache } from "react"
import { notFound } from "next/navigation"
import { Notice } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { BugDetail, type Bug } from "@/features/portal/bugs"
import { door } from "@/server/staff-session"

const UUID = /^[0-9a-f-]{36}$/
const read = cache((id: string) => door<Bug>("staff_read", "bug_reports", { id }).catch(() => null))
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return { title: (UUID.test(id) ? (await read(id))?.number : null) ?? "Bug report" }
}
export default async function BugReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Q }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()
  const b = await read(id)
  if (!b) notFound()
  return (<><Notice q={await searchParams} /><BugDetail b={b} admin={true} back="/admin/bug-reports" shotBase="/staff/bug-reports/shot" /></>)
}
