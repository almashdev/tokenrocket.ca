import type React from "react"
import type { Metadata, Viewport } from "next"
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0a0a0a",
}

export const metadata: Metadata = {
  metadataBase: new URL("https://tokenrocket.ca"),
  title: "TokenRocket — Web3 Growth Agency",
  description: "Marketing, community growth, and launch strategy for crypto projects. Token launches, KOL distribution, Zealy campaigns, and post-launch retention. No fluff. No guesswork.",
  keywords: ["web3 marketing", "crypto marketing agency", "token launch", "crypto community growth", "KOL distribution", "Zealy campaigns", "Web3 growth", "token launch strategy", "crypto influencer marketing"],
  authors: [{ name: "TokenRocket", url: "https://tokenrocket.ca" }],
  creator: "TokenRocket",
  alternates: {
    canonical: "https://tokenrocket.ca",
  },
  openGraph: {
    type: "website",
    url: "https://tokenrocket.ca",
    title: "TokenRocket — Web3 Growth Agency",
    description: "Marketing, community growth, and launch strategy for crypto projects. No fluff. No guesswork.",
    siteName: "TokenRocket",
    locale: "en_CA",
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
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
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
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://tokenrocket.ca/#organization",
        name: "TokenRocket",
        url: "https://tokenrocket.ca",
        logo: "https://tokenrocket.ca/images/logo-tr-205.png",
        description: "Web3 growth agency specializing in token launches, community growth, and crypto marketing.",
        sameAs: ["https://x.com/tokenrocket"],
      },
      {
        "@type": "WebSite",
        "@id": "https://tokenrocket.ca/#website",
        url: "https://tokenrocket.ca",
        name: "TokenRocket",
        publisher: { "@id": "https://tokenrocket.ca/#organization" },
      },
      {
        "@type": "ItemList",
        name: "TokenRocket Services",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Token Launch Strategy", description: "End-to-end launch planning from tokenomics to TGE." },
          { "@type": "ListItem", position: 2, name: "Community Growth", description: "Build engaged Discord & Telegram communities." },
          { "@type": "ListItem", position: 3, name: "KOL & Influencer Distribution", description: "Strategic partnerships with crypto influencers." },
          { "@type": "ListItem", position: 4, name: "Zealy & Galxe Campaigns", description: "Quest-based engagement campaigns that convert." },
          { "@type": "ListItem", position: 5, name: "Crypto Marketing Campaigns", description: "Multi-channel marketing across crypto verticals." },
          { "@type": "ListItem", position: 6, name: "Post-Launch Retention", description: "Keep your community engaged after launch." },
        ],
      },
    ],
  }

  return (
    <html lang="en" className="dark">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className={`${spaceGrotesk.variable} ${spaceMono.variable} font-mono antialiased`}>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
