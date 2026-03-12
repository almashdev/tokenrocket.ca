import type React from "react"
import type { Metadata } from "next"
import { Syne, DM_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"

const syne = Syne({ 
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-syne"
})

const dmMono = DM_Mono({ 
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-dm-mono"
})

export const metadata: Metadata = {
  title: "TokenRocket - Launch Your Crypto Project Into Orbit",
  description: "Marketing, community growth, and launch strategy for Web3 projects. No fluff. No guesswork.",
  generator: "v0.app",
  icons: {
    icon: [
      {
        url: "/icon-light-32x32.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-32x32.png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icon.svg",
        type: "image/svg+xml",
      },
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
      <body className={`${syne.variable} ${dmMono.variable} font-mono antialiased`}>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
