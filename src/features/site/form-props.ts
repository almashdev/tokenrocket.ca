import { list, options, setting, type SiteData } from "@/lib/site-types"
import type { EnquiryFormProps } from "./enquiry-form"

export function formProps(s: SiteData, form: EnquiryFormProps["form"], serviceSlug?: string, initial?: Record<string, unknown>): EnquiryFormProps {
  return { stages: options(s, "form.stages").map(({ id, label }) => ({ id, label })), budgets: options(s, "form.budget_bands").map(({ id, label }) => ({ id, label })), chains: list(s, "form.chains"), heardFrom: list(s, "form.heard_from"),
    services: s.services.map((v) => ({ slug: v.slug, title: v.title })), form, serviceSlug, initial, note: setting(s, "compliance.form_note"), turnstileKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined }
}
