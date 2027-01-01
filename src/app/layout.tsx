import { StaleGuard } from "@almash/kit/client-error/StaleGuard"
import type React from "react"
import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import { SITE } from "@/lib/site-seo"
import "./globals.css"
import "@almash/kit/ui/button-motion.css"
import "@almash/kit/select/select.css"
import "@almash/kit/ui/pill.css"
import { ButtonMotion } from "@almash/kit/ui/button-motion"
import { SelectSearch } from "@almash/kit/select"
import { Amounts } from "@almash/kit/forms/amounts"
import { DomGuard } from "@/lib/client-error/DomGuard"
import { searchVerification } from "@almash/kit/seo"

// Space Grotesk and Space Mono, self-hosted (SIL Open Font License, src/fonts): no request leaves the site for fonts.
const spaceGrotesk = localFont({ src: "../fonts/space-grotesk-latin-wght-normal.woff2", weight: "300 700", variable: "--font-space-grotesk", display: "swap" })
const spaceMono = localFont({ src: [{ path: "../fonts/space-mono-latin-400-normal.woff2", weight: "400" }, { path: "../fonts/space-mono-latin-700-normal.woff2", weight: "700" }], variable: "--font-space-mono", display: "swap" })

export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 5, themeColor: "#0a0a0a" }
export const metadata: Metadata = {
  metadataBase: new URL(SITE.origin), verification: searchVerification(process.env),
  applicationName: "TokenRocket",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: "/apple-icon.png" },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-CA" className="dark">
      <head><DomGuard /></head>
      <body className={`${spaceGrotesk.variable} ${spaceMono.variable} font-mono antialiased`}>{children}<StaleGuard /><ButtonMotion /><SelectSearch /><Amounts /></body>
    </html>
  )
}
