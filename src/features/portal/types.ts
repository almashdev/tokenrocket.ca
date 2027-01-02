/** A new lead that waits for one person first (Settings, Leads), and who in Sales is away. */
export interface LeadOffer { name: string; mine: boolean; until: string }
export interface Waves { minutes: number; people: Array<{ id: string; name: string; me: boolean; away_until: string | null }> }
export interface LeadRow {
  phone_unlocked?: boolean; phone_ask_open?: boolean; phone_unlocks?: Array<{ staff_id: string; name: string; since: string; by: string | null; reason: string | null }> | null; phone_people?: Array<{ id: string; name: string }> | null
  id: string; created_at: string; status: string; name: string | null; project_name: string | null; form: string; source: string; stage: string | null; budget_band: string | null; chain: string | null
  services: string[]; intent_score: number; intent_level: "cold" | "warm" | "hot"; why?: string | null; owner_id: string | null; owner_name: string | null; mine: boolean | null; email: string | null; phone: string | null; telegram: string | null
  reply_due_at: string; claimed_at: string | null; first_reply_at: string | null; next_step: string | null; hold_until: string | null; offer?: LeadOffer | null; country: string | null
}
export interface Todo { id: string; kind: string; title: string; detail: string | null; priority: number; url: string | null; created_at: string; role: string | null; due?: string | null }
export interface AlertRow { id: string; code: string; tier: string; title: string; body: string | null; url: string; created_at: string; read_at: string | null }
export interface SiteAlert { id: string; code: string; severity: string; title: string; detail: string | null; url: string | null; raised_at: string }
export type Q = Promise<{ error?: string; done?: string; note?: string; tab?: string; status?: string; q?: string; on?: string; from?: string; to?: string }>
