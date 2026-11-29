// This site's forms: server-side validation and the confirmation words.
import { z } from "zod"
import { isHoneypotFilled } from "@/lib/honeypot"
import { saveLead, type LeadDeps, type LeadResult } from "@/lib/leads"
import { stripControl } from "@/lib/text"

/** A single-line field: control characters become spaces before validation. */
const line = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (typeof v === "string" ? stripControl(v) : v), schema)
const optionalText = (max: number) => line(z.string().trim().max(max).optional().default(""))

export const contactSchema = z.object({
  name: line(z.string().trim().min(1, "Name is required").max(200)),
  email: line(z.string().trim().toLowerCase().email("Enter a valid email").max(254)),
  projectName: line(z.string().trim().min(1, "Project name is required").max(200)),
  projectStage: z.enum(["idea", "pre-launch", "live"]),
  budget: z.enum(["10k-25k", "25k-50k", "50k-100k", "100k+"]),
  timeline: optionalText(200),
  message: z.string().trim().max(5000).optional().default(""),
})

export async function submitContact(body: unknown, deps: LeadDeps): Promise<LeadResult> {
  if (isHoneypotFilled(body)) return { ok: true, id: "", emailed: false }
  const parsed = contactSchema.safeParse(body)
  if (!parsed.success) {
    return { ok: false, status: 400, error: parsed.error.issues[0]?.message ?? "Invalid form" }
  }
  const f = parsed.data
  return saveLead(
    {
      form: "project_inquiry",
      name: f.name,
      email: f.email,
      message: f.message,
      form_data: { project: f.projectName, stage: f.projectStage, budget: f.budget, timeline: f.timeline },
    },
    {
      subject: "We received your project inquiry | TokenRocket",
      intro: "Thanks for reaching out to TokenRocket. We have your inquiry and will get back to you within 24 hours.",
      outro: "We plan launches, grow communities and run KOL distribution for crypto projects. If you want to add anything, reply to this email.",
      cta: "Visit tokenrocket.ca",
    },
    deps
  )
}

