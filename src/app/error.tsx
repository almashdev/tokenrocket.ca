"use client"
import { useEffect } from "react"
import { recoverInBrowser } from "@/lib/client-error/recover"

// Any page that failed. A page left open across a release (a server action or script of the older build) or a busy
// server render reloads once by itself (release 46 port, lib/client-error/recover.ts); otherwise the person reloads.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { recoverInBrowser(error) }, [error])
  return (
    <main data-testid="error-panel" className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-lg text-center space-y-6">
        <h1 className="text-3xl font-sans font-extrabold text-white">Something went wrong on our side</h1>
        <p className="text-white/60 font-mono">Nothing you typed is lost if you go back. Reload the page in a moment.</p>
        <button data-bm="primary" onClick={() => { reset(); window.location.reload() }} className="min-h-11 px-5 rounded-md bg-red-600 hover:bg-red-700 text-white font-sans font-semibold">Reload the page</button>
      </div>
    </main>
  )
}
