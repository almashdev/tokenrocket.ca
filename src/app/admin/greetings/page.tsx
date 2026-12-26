import "@almash/kit/greetings/greetings.css"
import Link from "next/link"
import { GreetingsAdmin, type GreetingList } from "@almash/kit/greetings"
import { Card, Failed, Notice } from "@/features/portal/ui"
import type { Q } from "@/features/portal/types"
import { greetingSave } from "@/server/actions/staff"
import { door } from "@/server/staff-session"

export const metadata = { title: "Marketing email" }

// REQ-045: the email each client gets on a holiday. Words only: TokenRocket has no discount codes and no points.
export default async function Greetings({ searchParams }: { searchParams: Q }) {
  const d = await door<GreetingList & { blocked: "address" | "email" | null }>("admin_read", "greetings")
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Marketing email</h1>
    <Notice q={await searchParams} />
    {d.blocked === "address" && <Failed>No greeting goes out until the <Link href="/admin/settings?section=business#s-brand.mailing_address" className="underline">mailing address</Link> is filled in.</Failed>}
    {d.blocked === "email" && <Failed>No greeting goes out while email is switched off in <Link href="/admin/settings?section=emails#s-email.ses_enabled" className="underline">Settings</Link>.</Failed>}
    <div data-voice-skip><Card><GreetingsAdmin data={d} save={greetingSave} codes={false} points={false} /></Card></div>
  </>)
}
