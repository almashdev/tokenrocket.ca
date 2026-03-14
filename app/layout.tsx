import type React from "react"
import type { Metadata } from "next"
import { Space_Grotesk, Space_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"
import "./globals.css"

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-space-grotesk"
})

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-mono"
})

export const metadata: Metadata = {
  metadataBase: new URL("https://tokenrocket.ca"),
  title: "TokenRocket — Web3 Growth Agency",
  description: "Marketing, community growth, and launch strategy for crypto projects. Token launches, KOL distribution, Zealy campaigns, and post-launch retention. No fluff. No guesswork.",
  keywords: ["web3 marketing", "crypto marketing agency", "token launch", "crypto community growth", "KOL distribution", "Zealy campaigns", "Web3 growth", "token launch strategy", "crypto influencer marketing"],
  openGraph: {
    type: "website",
    url: "https://tokenrocket.ca",
    title: "TokenRocket — Web3 Growth Agency",
    description: "Marketing, community growth, and launch strategy for crypto projects. No fluff. No guesswork.",
    siteName: "TokenRocket",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "TokenRocket — Web3 Growth Agency" }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@tokenrocket",
    creator: "@tokenrocket",
    title: "TokenRocket — Web3 Growth Agency",
    description: "Marketing, community growth, and launch strategy for crypto projects. No fluff. No guesswork.",
    images: ["/images/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/icon-light-32x32.png", media: "(prefers-color-scheme: light)" },
      { url: "/icon-dark-32x32.png", media: "(prefers-color-scheme: dark)" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-icon.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${spaceGrotesk.variable} ${spaceMono.variable} font-mono antialiased`}>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
