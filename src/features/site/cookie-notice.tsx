"use client"

import "@almash/kit/ui/cookie-bar.css"
import { CookieBar } from "@almash/kit/ui/cookie-bar"
import { consentChoice } from "./beacon"

// The cookie notice is the kit's one compact bar (REQ-096): essential storage only until the visitor chooses, and OK is
// as easy to tap as the other choice. Its text stays short on purpose so it never becomes the page's largest paint.
export function CookieNotice() {
  return <CookieBar text="Our own analytics, no ad trackers. OK lets us keep a visitor id in your browser."
    decided={() => consentChoice() !== null}
    onChoice={(c) => { try { window.localStorage.setItem("tr_consent", c === "all" ? "analytics" : "essential"); window.dispatchEvent(new Event("almash:consent")) } catch { /* private mode */ } }}
    privacyHref="/privacy" okLabel="OK" />
}
