// This site's brand for emails and the Admin portal. Addresses can be
// changed per environment without a code change (see .env.example).
export const BRAND = {
  name: "TokenRocket",
  website: "https://tokenrocket.ca",
  tagline: "Web3 growth agency. Token launches, community growth, KOL distribution.",
  headerBg: "#020408",
  headerTextColor: "#FFFFFF",
  accentColor: "#DC2626",
  ctaTextColor: "#FFFFFF",
  from: process.env.EMAIL_FROM ?? "TokenRocket <noreply@tokenrocket.ca>",
  replyTo: process.env.EMAIL_REPLY_TO ?? "abbas@tokenrocket.ca",
  notifyTo: process.env.LEAD_NOTIFY_TO ?? "abbas@tokenrocket.ca",
}

export type Brand = typeof BRAND
