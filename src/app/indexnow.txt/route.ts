import { setting, site } from "@/lib/site"

// The IndexNow key file. Empty key: 404, and the tick sends no pings.
export const dynamic = "force-dynamic"
export async function GET(): Promise<Response> {
  const key = setting(await site(), "seo.indexnow_key")
  return /^[a-f0-9-]{8,128}$/i.test(key) ? new Response(key, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } }) : new Response("Not found", { status: 404 })
}
