"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"

// Lists update without a reload: ask for the topic versions every 10 seconds (once a minute in a hidden tab) and
// refresh the page data only when a topic this screen shows has changed.
export function Live({ topics }: { topics: string[] }) {
  const router = useRouter()
  const seen = useRef<Record<string, number> | null>(null)
  useEffect(() => {
    let stop = false
    async function poll() {
      try {
        const r = await fetch("/api/live", { cache: "no-store" })
        if (r.ok && !document.querySelector('[data-testid="error-panel"]')) { // a failing page is not sent back to a busy server
          const v = (await r.json()) as Record<string, number>
          if (seen.current && topics.some((t) => (v[t] ?? 0) !== (seen.current![t] ?? 0))) router.refresh()
          seen.current = v
        }
      } catch { /* try again next time */ }
      if (!stop) timer = window.setTimeout(poll, document.visibilityState === "hidden" ? 60000 : 10000)
    }
    let timer = window.setTimeout(poll, 3000)
    return () => { stop = true; window.clearTimeout(timer) }
  }, [router, topics])
  return null
}
