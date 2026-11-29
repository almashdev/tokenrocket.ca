// This site's forms: server-side validation and the confirmation words.
import { z } from "zod"
import { escapeHtml } from "@/lib/email/templates"
import { saveLead, type LeadDeps, type LeadResult } from "@/lib/leads"

const optionalText = (max: number) => z.string().trim().max(max).optional().default("")

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  projectName: z.string().trim().min(1, "Project name is required").max(200),
  projectStage: z.enum(["idea", "pre-launch", "live"]),
  budget: z.enum(["10k-25k", "25k-50k", "50k-100k", "100k+"]),
  timeline: optionalText(200),
  message: optionalText(5000),
})

export async function submitContact(body: unknown, deps: LeadDeps): Promise<LeadResult> {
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
      intro: `Thanks for reaching out to TokenRocket. We have your inquiry for <strong>${escapeHtml(f.projectName)}</strong> and will get back to you within 24 hours.`,
      outro: "We plan launches, grow communities and run KOL distribution for crypto projects. If you want to add anything, reply to this email.",
      cta: "Visit tokenrocket.ca",
    },
    deps
  )
}

