import { llmsFull } from "@almash/kit/seo"
import { facts } from "@/lib/llms"
import { site } from "@/lib/site"

export const dynamic = "force-dynamic"
export async function GET(): Promise<Response> {
  return new Response(llmsFull(facts(await site())), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } })
}
