import { notFound, permanentRedirect, redirect } from "next/navigation"
import { site } from "@/lib/site"

// Any address no page answers: a moved URL goes to its new home (Admin-managed redirects), everything else is a 404.
export default async function Rest({ params }: { params: Promise<{ rest: string[] }> }) {
  const path = `/${(await params).rest.join("/")}`.toLowerCase()
  const hit = (await site()).redirects.find((r) => r.from === path)
  if (hit) { if (hit.code === 302) redirect(hit.to); permanentRedirect(hit.to) }
  notFound()
}
