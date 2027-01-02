// Admin > Settings (REQ-028): which section a setting is in, what it is called and how its value is typed. The database keeps
// the key, the value and the rules; a setting this file does not name still shows, with the database's own label. Pure.
export interface SettingRow { key: string; value: unknown; grp: string; label: string; is_public: boolean }
export interface Section { id: string; title: string; about: string; groups: string[] }
export const SECTIONS: Section[] = [
  { id: "business", title: "Business details", about: "Name, address and how people reach us.", groups: ["brand", "contact"] },
  { id: "form", title: "Enquiry form", about: "What the form asks, the notes under it and the countries it refuses.", groups: ["form", "compliance"] },
  { id: "leads", title: "Leads and replies", about: "Reply targets and what makes a lead warm or hot.", groups: ["leads"] },
  { id: "billing", title: "Proposals and billing", about: "Deposit, due dates, reminders, tax and refund limits.", groups: ["proposals", "billing"] },
  { id: "documents", title: "Documents to sign", about: "How long a signing link works and how many of these emails go out.", groups: ["documents"] },
  { id: "crypto", title: "Crypto payments", about: "How long a quoted amount holds and what counts as paid.", groups: ["crypto"] },
  { id: "accounting", title: "Accounting", about: "The books, the exchange rate and the monthly statement.", groups: ["ledger"] },
  { id: "emails", title: "Emails we send", about: "Sender, daily limits, quiet hours and the daily digest.", groups: ["email", "notices"] },
  { id: "growth", title: "Referrals and reviews", about: "The referral reward and when ratings show.", groups: ["referral", "reviews"] },
  { id: "reports", title: "Results reports", about: "When a live project is due its next report.", groups: ["reports"] },
  { id: "pages", title: "Personal pages", about: "The public pages of the people in Sales.", groups: ["pages"] },
  { id: "seo", title: "Search engines", about: "Which pages may be indexed and the daily limits.", groups: ["seo"] },
  { id: "social", title: "Social plan", about: "Channels, how often and what the plan is about.", groups: ["social"] },
  { id: "game", title: "Prize game", about: "The game on the site and its prize.", groups: ["game"] },
  { id: "files", title: "Files from clients", about: "How long the files a client puts on a project are kept.", groups: ["files"] },
  { id: "account", title: "Client account", about: "Sign-in links and reminders in the client account.", groups: ["portal"] }]
/** The Admin's own email choices are a section too; they are kept per person, not in the settings table. */
export const MY_EMAILS: Section = { id: "my-emails", title: "Emails to you", about: "Which staff emails reach you at once, once a day or not at all.", groups: [] }

export type Kind = "switch" | "number" | "dollars" | "percent" | "text" | "long" | "lines" | "options" | "choice" | "json"
interface Plain { label: string; help?: string; kind?: Kind; unit?: string; choices?: Array<[string, string]> }
export interface Field extends Plain { key: string; kind: Kind; shown: string; isPublic: boolean }

const PLAIN: Record<string, Plain> = {
  "brand.name": { label: "Brand name" },
  "brand.legal_name": { label: "Legal name", help: "The company that runs TokenRocket: shown in the terms, the privacy policy, About, the footer and emails." },
  "brand.mailing_address": { label: "Mailing address", help: "Goes at the end of emails. Marketing email stays off until this is filled in." },
  "brand.telegram_handle": { label: "Telegram name", help: "Without the @. The contact link uses it." },
  "brand.timezone": { label: "Staff time zone", help: "A name like America/Toronto. Digests and staff times use it." },
  "contact.desk_email": { label: "Desk email", help: "Shown on the site. Replies to our emails arrive here." },
  "contact.privacy_email": { label: "Privacy email", help: "Where privacy questions go." },
  "contact.reply_promise": { label: "Reply time we promise", help: "Shown beside the form, for example: within 24 hours." },
  "form.budget_bands": { label: "Budget choices", help: "One per line: short code | what people read | intent points. Keep a code that is already in use.", kind: "options" },
  "form.stages": { label: "Project stages", help: "One per line: short code | what people read. Keep a code that is already in use.", kind: "options" },
  "form.chains": { label: "Chains", help: "One per line." },
  "form.heard_from": { label: "Answers to \"How did you hear about us?\"", help: "One per line." },
  "form.draft_days": { label: "Keep a saved draft for", unit: "days", help: "After this the draft link stops working." },
  "form.remind_hours": { label: "Remind a person of their saved enquiry after", unit: "hours", help: "Once. 0 turns it off." },
  "compliance.footer_note": { label: "Note in the footer", kind: "long" },
  "compliance.form_note": { label: "Note under the form", kind: "long" },
  "compliance.refusal_message": { label: "What a refused visitor reads", kind: "long" },
  "compliance.refused_countries": { label: "Countries we refuse", help: "Two capital letters per line, for example KP. Review the list with counsel." },
  "leads.first_reply_target_minutes": { label: "First reply within", unit: "minutes" },
  "leads.unassigned_alert_minutes": { label: "Alert when nobody takes a lead for", unit: "minutes" },
  "leads.unassigned_repeat_minutes": { label: "Alert again while nobody takes it, after", unit: "minutes", help: "Between 8:00 and 21:00, 3 times at most, each wait twice the last. 0 sends one alert only." },
  "leads.quiet_days": { label: "A lead stands under Gone quiet after", unit: "days without a word" },
  "leads.claim_minutes": { label: "A claim holds a lead for", unit: "minutes", help: "With no first reply by then the lead goes back to the open pool." },
  "leads.waves_on": { label: "Offer a new lead to one person in Sales at a time", help: "Off: everyone in Sales hears of a new lead at once. On: one person who is not away and not in quiet hours hears of it first, then the next, then everyone." },
  "leads.wave_minutes": { label: "Each person has", unit: "minutes to take it" },
  "leads.wave_people": { label: "Before everyone hears of it, offer it to", unit: "people" },
  "unanswered.message_target_minutes": { label: "Answer a client message within", unit: "minutes" },
  "kpi.reply_rate_target_pct": { label: "First replies in time, target", unit: "percent" },
  "intent.warm_at": { label: "A lead is warm from", unit: "points" },
  "intent.hot_at": { label: "A lead is hot from", unit: "points" },
  "intent.launch_soon_days": { label: "A launch is near when it is within", unit: "days" },
  "intent.launch_soon_score": { label: "Points for a near launch", unit: "points" },
  "intent.per_service_score": { label: "Points for each service asked for", unit: "points", help: "Up to four services count." },
  "intent.return_visit_score": { label: "Points for coming back another day", unit: "points" },
  "proposals.valid_days": { label: "A proposal can be accepted for", unit: "days" },
  "proposals.start_warn_days": { label: "Chase an unsigned proposal", unit: "days before the work must start", help: "The day comes from the client's launch day and the weeks in the proposal." },
  "proposals.reminder_days": { label: "Remind the client before it expires", unit: "days before" },
  "proposals.change_valid_days": { label: "The price of a change holds for", unit: "days" },
  "proposals.change_reminder_days": { label: "Remind the client before the price of a change closes", unit: "days before", help: "Once. 0 turns it off." },
  "billing.deposit_pct": { label: "Deposit", unit: "percent of the price" },
  "billing.balance_due_days": { label: "An invoice is due after", unit: "days" },
  "billing.chase_every_days": { label: "Remind about an overdue invoice every", unit: "days" },
  "billing.chase_max": { label: "Most reminders for one invoice", unit: "reminders" },
  "billing.reminders_per_person": { label: "Most payment reminders one person sends by hand in a day", unit: "reminders", help: "A client gets one a day at most, between 9:00 and 19:00." },
  "billing.cancel_refund_pct": { label: "Deposit returned when a client cancels before work starts", unit: "percent" },
  "billing.discount_max_pct": { label: "Largest price cut Sales and Delivery give alone", unit: "percent of the project price", help: "More than this needs an Admin." },
  "billing.refund_finance_limit_cents": { label: "Refunds above this need an Admin", kind: "dollars", unit: "in the invoice currency", help: "An Admin who did not ask for the refund decides." },
  "billing.tax_bp_ca": { label: "HST for Canadian clients", kind: "percent", unit: "percent", help: "Clients outside Canada pay no Canadian tax." },
  "billing.terms_version": { label: "Version of the client terms", help: "Change it only when the terms change: every client is then asked to accept them again." },
  "documents.link_days": { label: "A signing link works for", unit: "days, 1 to 90" },
  "documents.daily_emails": { label: "Most emails to signers from one person", unit: "a day", help: "An Admin has no limit." },
  "crypto.quote_minutes": { label: "Hold a quoted amount for", unit: "minutes" },
  "crypto.watch_hours": { label: "Still match a late transfer for", unit: "hours after the quote ends" },
  "crypto.stale_hours": { label: "Treat an unconfirmed transfer as dropped after", unit: "hours" },
  "crypto.under_bp": { label: "Count as paid in full when short by up to", kind: "percent", unit: "percent" },
  "crypto.over_bp": { label: "Flag as over-paid when above by", kind: "percent", unit: "percent" },
  "crypto.link_days": { label: "A payment link works for", unit: "days" },
  "pages.on": { label: "Personal pages are on", help: "Off takes every personal page off the site at once." },
  "pages.items": { label: "Most services on a personal page", unit: "services", help: "A person with the full page has no limit." },
  "pages.blocked_words": { label: "Words a personal page may not use", help: "One per line." },
  "pages.domain_target": { label: "Where a person's own domain points", help: "The server name for their DNS record. Leave it empty: the server's certificates must be set up for it first (docs/changes/0083), and own domains stay off until then." },
  "ledger.usd_cad": { label: "Canadian dollars for 1 US dollar", help: "For example 1.38. A payment in US dollars is not booked without it." },
  "ledger_on": { label: "Keep the books automatically", help: "Every payment and refund is booked as it happens." },
  "ledger_statement_on": { label: "Email the monthly statement", help: "To Finance and the Admins on the 1st." },
  "email.from": { label: "Sender name and address", help: "Written as Name <address>." },
  "email.staff_notify": { label: "Who is emailed about a new enquiry", help: "One address per line." },
  "email.ses_enabled": { label: "Send through Amazon SES", help: "Used once SES is set up." },
  "email.ses_daily_cap": { label: "Most emails a day through SES", unit: "emails" },
  "email.transactional_fallback": { label: "Let receipts and sign-in emails use the marketing sender when SES cannot send" },
  "email.fallback_daily_cap": { label: "Most emails a day through the marketing sender", unit: "emails" },
  "email.quiet_from_hour": { label: "No marketing email from", unit: "o'clock, 0 to 23, the reader's time" },
  "email.quiet_until_hour": { label: "No marketing email until", unit: "o'clock, 0 to 23, the reader's time" },
  "email.next_project_days": { label: "Ask a client about the next project after", unit: "days from delivery", help: "Once, to clients who agreed to marketing email. Greetings must be on and our mailing address filled in. 0 turns it off." },
  "digest.evening_hour": { label: "Evening digest goes out at", unit: "o'clock, staff time, before 21", help: "Only to people who switched it on under Alerts." },
  "digest.hour": { label: "Daily digest goes out at", unit: "o'clock, 0 to 23, staff time" },
  "referral.client_reward_bp": { label: "Reward for a client who sends us a project", kind: "percent", unit: "percent of what the new client pays", help: "0 means no reward." },
  "referral.cookie_days": { label: "Remember a referral link for", unit: "days" },
  "reviews.minimum_to_show": { label: "Show ratings from", unit: "published reviews" },
  "seo.search_scope": { label: "Pages offered to search engines", kind: "choice", choices: [["core", "Core pages"], ["full", "All pages"]] },
  "seo.price_currency": { label: "Currency on the cost pages", help: "A three-letter code, for example USD." },
  "seo.indexnow_key": { label: "IndexNow key", help: "Tells Bing and others about changed pages. Empty turns it off." },
  "seo.chain_feed_url": { label: "Chain data address", help: "Must start with https://. Empty turns the feed off." },
  "seo.chain_feed_max_age_h": { label: "Chain data is old after", unit: "hours", help: "Old data takes the chain's pages out of the index." },
  "seo.gsc_inspect_per_day": { label: "Pages checked in Search Console", unit: "a day" },
  "seo.gsc_rewrite_per_day": { label: "Pages put forward for a rewrite", unit: "a day" },
  "social.channels": { label: "Channels", help: "One per line: linkedin, x, telegram." },
  "social.posts_per_week": { label: "Posts on each channel", unit: "a week" },
  "social.topics": { label: "Topics", help: "One per line. The plan takes them in turn." },
  "game.on": { label: "Show the game on the site", help: "Write the prize first." },
  "game.prize": { label: "Prize", help: "In words, for example: 5% off your first project. Every player wins it." },
  "game.code_percent": { label: "A prize code takes off", unit: "percent of the project price", help: "With 0 here and 0 in the two amounts, a prize code has no value yet and nobody can use one." },
  "game.code_usd_cents": { label: "Or an amount in USD", kind: "dollars", unit: "USD", help: "Used when the percent is 0." },
  "game.code_cad_cents": { label: "Or an amount in CAD", kind: "dollars", unit: "CAD", help: "Used when the percent is 0." },
  "game.valid_days": { label: "A prize code works for", unit: "days" },
  "game.remind_days": { label: "Remind a player before a prize code ends", unit: "days before", help: "Once, to people who agreed to marketing email. 0 turns it off." },
  "reports.remind_days": { label: "Remind the delivery lead when a live project has had no report for", unit: "days" },
  "files.retention_on": { label: "Delete a client's files after the project ends", help: "The delivery lead gets a To do 14 days before. Signed documents and invoices are never touched." },
  "files.retention_months": { label: "Delete them after", unit: "months from the end of the project", help: "1 to 120. Used only while the switch above is on." },
  "portal.link_minutes": { label: "A sign-in link works for", unit: "minutes", help: "Each link works once." },
  "portal.data_check_later_hours": { label: "\"Remind me later\" hides a data check for", unit: "hours" }
}
/** Settings nothing uses any more: no card processor, so no card fee. */
const UNUSED = new Set(["ledger_card_fee_bps", "ledger_card_fee_cents"])

const isOptions = (v: unknown): v is Array<{ id: string; label: string; score?: number }> => Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "object" && x !== null && "id" in x && "label" in x)
function kindOf(v: unknown): Kind {
  if (typeof v === "boolean") return "switch"
  if (typeof v === "number") return "number"
  if (typeof v === "string") return v.length > 90 ? "long" : "text"
  if (Array.isArray(v) && v.every((x) => typeof x === "string")) return "lines"
  return isOptions(v) ? "options" : "json"
}
/** The value as it is typed on the page. */
export function show(kind: Kind, v: unknown): string {
  if ((kind === "dollars" || kind === "percent") && typeof v === "number") return String(v / 100)
  if (kind === "lines" && Array.isArray(v)) return v.join("\n")
  if (kind === "options" && Array.isArray(v)) return (v as Array<{ id: string; label: string; score?: number }>).map((o) => [o.id, o.label, ...(o.score === undefined ? [] : [o.score])].join(" | ")).join("\n")
  if (kind === "json") return JSON.stringify(v, null, 1)
  return String(v)
}
export function fieldOf(r: SettingRow): Field {
  const p = PLAIN[r.key] ?? { label: r.label }
  const kind = p.kind ?? kindOf(r.value)
  return { ...p, key: r.key, kind, shown: show(kind, r.value), isPublic: r.is_public }
}

export interface Filled extends Section { fields: Field[] }
/** Every section with its settings; a group this file does not know gets a section of its own, so nothing is out of reach. */
export function sectionsOf(rows: SettingRow[]): Filled[] {
  const live = rows.filter((r) => !UNUSED.has(r.key)), known = new Set(SECTIONS.flatMap((s) => s.groups))
  const extra = [...new Set(live.map((r) => r.grp))].filter((g) => !known.has(g)).map((g) => ({ id: g, title: g.charAt(0).toUpperCase() + g.slice(1).replace(/_/g, " "), about: "Other settings.", groups: [g] }))
  const order = Object.keys(PLAIN), at = (k: string) => { const i = order.indexOf(k); return i < 0 ? order.length : i }
  return [...SECTIONS, ...extra].map((s) => ({ ...s, fields: live.filter((r) => s.groups.includes(r.grp)).sort((a, b) => at(a.key) - at(b.key)).map(fieldOf) })).filter((s) => s.fields.length > 0)
}
/** The settings that hold every word typed: in the name, the help, the section or the value. */
export function findSettings(sections: Filled[], q: string): Array<{ section: Filled; field: Field }> {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return sections.flatMap((section) => section.fields.map((field) => ({ section, field }))).filter(({ section, field }) => {
    const all = [field.label, field.help, field.unit, section.title, field.key, field.shown].join(" ").toLowerCase()
    return words.every((w) => all.includes(w))
  })
}

export type Parsed = { ok: true; value: unknown } | { ok: false; message: string }
const bad = (message: string): Parsed => ({ ok: false, message })
/** What was typed, back as the value the database keeps. `old` is the stored value: a list of choices keeps its shape. */
export function parse(kind: Kind, typed: string, old: unknown): Parsed {
  const t = typed.replace(/\r\n/g, "\n").trim()
  if (kind === "switch") return { ok: true, value: t === "true" }
  if (kind === "number") return /^\d{1,9}$/.test(t) ? { ok: true, value: Number(t) } : bad("Type a whole number, 0 or more.")
  if (kind === "dollars" || kind === "percent") return /^\d{1,9}(\.\d{1,2})?$/.test(t) ? { ok: true, value: Math.round(Number(t) * 100) } : bad("Type a number with at most two decimals.")
  if (kind === "lines") return { ok: true, value: t.split("\n").map((x) => x.trim()).filter(Boolean) }
  if (kind === "json") { try { return { ok: true, value: JSON.parse(t) as unknown } } catch { return bad("This is not valid JSON. Check the brackets and quotes.") } }
  if (kind === "options") {
    const scored = isOptions(old) && old.some((o) => o.score !== undefined)
    const rows = t.split("\n").filter((x) => x.trim()).map((x) => x.split("|").map((y) => y.trim()))
    const shape = scored ? "code | words | points" : "code | words"
    if (!rows.length) return bad("Keep at least one line.")
    if (rows.some((r) => r.length !== (scored ? 3 : 2) || !r[0] || !r[1] || (scored && !/^\d{1,3}$/.test(r[2]!)))) return bad(`Write each line as ${shape}.`)
    if (new Set(rows.map((r) => r[0])).size !== rows.length) return bad("Two lines have the same code.")
    return { ok: true, value: rows.map((r) => scored ? { id: r[0], label: r[1], score: Number(r[2]) } : { id: r[0], label: r[1] }) }
  }
  return { ok: true, value: t }
}

/** Plain names for the staff emails an Admin chooses about. */
const EMAILS: Record<string, string> = {
  staff_enquiry_new: "A new enquiry", staff_enquiry_waiting: "An enquiry waits for a reply", staff_proposal_accepted: "A client accepted a proposal", staff_case_study_answered: "A client answered a case study", staff_client_message: "A client wrote a message",
  staff_milestone_answered: "A client answered a milestone", staff_change_request: "A client asked for a change", staff_change_answered: "A client answered a change quote", staff_review_received: "A review came in", staff_document_signed: "A document you sent is signed",
  staff_approval_needed: "A refund needs a decision", staff_payment_received: "A payment came in", staff_ledger_statement: "The monthly statement", staff_site_alert: "Something on the site needs a person",
  staff_site_recovered: "A site problem is over", staff_digest: "The daily digest", staff_evening: "The evening digest", staff_weekly: "The weekly digest", staff_calendar_invite: "A calendar invitation", campaign_test: "A test of a marketing email", staff_notify_digest: "Your saved-up notices"
}
export const emailName = (template: string, label: string | null): string => EMAILS[template] ?? label ?? template.replace(/^staff_/, "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())
