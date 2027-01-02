"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { createUploads, formSender } from "@almash/kit/uploads"
import { MultiPhoto } from "@almash/kit/uploads/picker"
import { UploadTray } from "@almash/kit/uploads/tray"
import "@almash/kit/uploads/uploads.css"
import { BTN_QUIET } from "@/features/account/ui"
import { FILE_TYPES } from "@/features/projects/files"

const s = (n: number) => (n === 1 ? "" : "s")
// The files a client sends from their account, behind them. They are held in memory only: nothing of theirs stays on a shared computer after sign-out.
const clientUploads = createUploads({ name: "tokenrocket-client", senders: { projectFile: formSender((a) => `/account/projects/${a.project}/files`) },
  words: { choose: "Choose files", unreadable: "That file could not be read. Choose another one.", gone: "The file is no longer here. Add it again.", signIn: "Sign in again, then add the file.", photo: (n) => `file ${n}`,
    allSent: (n) => `${n} file${s(n)} sent.`, tray: (n) => `Sending ${n} file${s(n)}` } })

/** What is still on its way, on every page of the account. `user` is the client's id, or null when nobody is signed in. */
export function ClientTray({ user }: { user: string | null }) {
  const router = useRouter()
  return <UploadTray box={clientUploads} user={user} onSaved={() => router.refresh()} link={(href, text, c) => <Link href={href} className={c}>{text}</Link>} />
}
export const AddFiles = ({ project, already }: { project: string; already: number }) => (
  <MultiPhoto box={clientUploads} group={`project-files:${project}`} sender="projectFile" args={{ project }} alone keep={false} shrink={false} camera={false} max={100} already={already} maxMb={20} accept={FILE_TYPES}
    label="Send us files" hint="PDF, JPG or PNG, up to 20 MB each. Only you and the people on your project can open them. Never send a private key or a seed phrase." buttonClass={BTN_QUIET} testId="project-files" />)
