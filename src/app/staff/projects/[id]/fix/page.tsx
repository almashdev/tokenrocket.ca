import Link from "next/link"
import { Card, Table, when } from "@/features/portal/ui"
import { StepFixForm } from "@/features/projects/StepFixForm"
import { NOT_HERE, sentIntro, stepTitle, type StepFix } from "@/features/projects/step-fix"
import { door } from "@/server/staff-session"
import { DbError } from "@/lib/db/repo"
import { notFound } from "next/navigation"

export const metadata = { title: "Put a step right" }
// One step of a project, undone, backdated or passed by an Admin (0163). It first says what the client was already sent about it.
export default async function FixStep({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const [{ id }, q] = await Promise.all([params, searchParams])
  const s = await door<StepFix>("staff_read", "step_fix", { id, step: q.step ?? "project" }).catch((e: unknown) => { if (e instanceof DbError) notFound(); throw e })
  return (<>
    <p className="text-sm font-mono text-white/65"><Link href="/staff/projects" className="underline">Projects</Link> / <Link href={`/staff/projects/${s.id}`} className="underline">{s.number}</Link></p>
    <h1 className="text-2xl font-sans font-extrabold text-white">Put a step right</h1>
    <p className="text-sm font-mono text-white/80">{stepTitle(s)}{s.milestone ? `, on ${s.project_name}` : ""}</p>
    <Card title="What the client was sent"><p className="text-sm font-mono text-white/80" data-testid="step-sent">{sentIntro(s)}</p>
      {s.sent.length > 0 && <Table head={["When", "What", "How"]} rows={s.sent.map((n) => [when(n.at), n.code.replace(/_/g, " "), n.emailed ? "email and account" : "account only"])} />}</Card>
    <Card title="The change">{s.options.length ? <StepFixForm s={s} /> : <p className="text-sm font-mono text-white/80">{NOT_HERE}</p>}</Card>
  </>)
}
