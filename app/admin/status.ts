// Copied from the almash build (app/admin/contacts/page.tsx STATUS_COLORS).
import type { LeadStatus } from "@/lib/leads"

export const STATUS_COLORS: Record<LeadStatus, string> = {
  new: "bg-blue-500/20 text-blue-400",
  quoted: "bg-yellow-500/20 text-yellow-400",
  follow_up_1: "bg-orange-500/20 text-orange-400",
  follow_up_2: "bg-orange-500/20 text-orange-400",
  follow_up_3: "bg-red-500/20 text-red-400",
  closed_won: "bg-green-500/20 text-green-400",
  closed_lost: "bg-zinc-500/20 text-zinc-400",
}

export function statusLabel(status: string): string {
  return status.replace(/_/g, " ")
}
