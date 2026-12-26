"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import type { FormEvent, ReactNode } from "react"
import { BugReportButton } from "@almash/kit/bug-report/button"
import { MultiPhoto } from "@almash/kit/uploads/picker"
import { UploadTray } from "@almash/kit/uploads/tray"
import "@almash/kit/uploads/uploads.css"
import { BTN_QUIET } from "@/features/portal/ui"
import { staffUploads } from "./queue"

/** What is still on its way, on every page of the portal. `user` is the staff member's id. */
export function FileTray({ user }: { user: string }) {
  const router = useRouter()
  return <UploadTray box={staffUploads} user={user} onSaved={() => router.refresh()} link={(href, text, c) => <Link href={href} className={c}>{text}</Link>} />
}

/** Report a bug: its pictures go out while the person writes, and Send is done at once. */
export const ReportBug = (p: { portal: string; buttonClass: string; primaryClass: string }) => <BugReportButton {...p} uploads={staffUploads} mineHref="/staff/bug-reports" />

/** The one photo of a person's own page. It is saved when it arrives; the person can go on meanwhile. */
export const PagePhoto = ({ has }: { has: boolean }) => (
  <MultiPhoto box={staffUploads} group="page-photo" sender="pagePhoto" alone max={1} maxMb={5} accept="image/jpeg,image/png" label="Your photo (JPG or PNG)" hint="It is saved as soon as it arrives. You can carry on."
    chooseLabel={has ? "Change the photo" : "Choose a photo"} buttonClass={BTN_QUIET} testId="page-photo" />)

/** Sign out: a photo that still waits on this device goes first. A browser that never answers keeps nobody signed in. */
export function SignOutForm({ action, children }: { action: string; children: ReactNode }) {
  async function out(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    await Promise.race([staffUploads.signOut(), new Promise((r) => setTimeout(r, 2000))]).catch(() => undefined)
    form.submit()
  }
  return <form method="post" action={action} onSubmit={out}>{children}</form>
}
