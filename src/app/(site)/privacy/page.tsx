import type { Metadata } from "next"
import { LegalPage } from "@/features/site/legal-page"
import { pageInfo } from "@/lib/pages"
import { meta } from "@/lib/site-seo"

const info = pageInfo("/privacy")
export const metadata: Metadata = meta({ title: info.title, description: info.description, path: "/privacy" })
export default function Page() { return <LegalPage code="privacy" /> }
