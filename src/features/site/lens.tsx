"use client"

import { useEffect } from "react"
import { startLens } from "@almash/kit/lens/recorder"
import { LENS_SKIP } from "@/lib/lens-skip"
import { consentChoice } from "./beacon"

// Lens (REQ-103, kit 0.41.0): clicks, scroll depth and a masked copy of public pages, only after the visitor pressed OK in the
// cookie notice. Nothing typed is read; account, proposal, pay and review pages are never recorded (kit lensSkip plus lib/lens-skip.ts).
const consent = () => consentChoice() === "analytics"
export function Lens() {
  useEffect(() => { startLens({ consent, skip: LENS_SKIP }) }, [])
  return null
}
