import { ogHandler } from "@almash/kit/seo"

export const dynamic = "force-dynamic"
const handler = ogHandler({ brand: "TokenRocket", style: { background: "#020408", foreground: "#ffffff", accent: "#dc2626" } })
export const GET = (req: Request) => handler(req)
