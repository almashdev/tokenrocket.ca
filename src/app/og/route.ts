import { ImageResponse } from "next/og"
import { ogHandler } from "@almash/kit/seo"

export const dynamic = "force-dynamic"
const handler = ogHandler({ ImageResponse, brand: "TokenRocket", style: { background: "#020408", foreground: "#ffffff", accent: "#dc2626" }, logo: { file: "icon.svg", width: 96, height: 96, name: true } })
export const GET = (req: Request) => handler(req)
