import { list, options, setting, type SiteData } from "@/lib/site-types"
import type { Plan } from "@/features/tools/plan"
import type { EnquiryFormProps } from "./enquiry-form"

export function formProps(s: SiteData, form: EnquiryFormProps["form"], serviceSlug?: string, initial?: Record<string, unknown>, plan?: Plan | null): EnquiryFormProps {
  return { stages: options(s, "form.stages").map(({ id, label }) => ({ id, label })), budgets: options(s, "form.budget_bands").map(({ id, label }) => ({ id, label })), chains: list(s, "form.chains"), heardFrom: list(s, "form.heard_from"),
    services: s.services.map((v) => ({ slug: v.slug, title: v.title })), form, serviceSlug, initial, plan: plan ? { tool: plan.tool, title: plan.title, query: plan.query } : undefined, replyPromise: setting(s, "contact.reply_promise"), note: setting(s, "compliance.form_note"), turnstileKey: process.env.TURNSTILE_SITE_KEY || undefined }
}
