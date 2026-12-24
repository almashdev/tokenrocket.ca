"use client"

import { useState } from "react"

const CLS = "tl-btn"
/** Copies the text and says so. Where the browser refuses the clipboard, it says that and the text stays on the page. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [said, setSaid] = useState("")
  const copy = async () => { try { await navigator.clipboard.writeText(text === "address" ? window.location.href : text); setSaid("Copied") } catch { setSaid("Your browser did not allow copying") } window.setTimeout(() => setSaid(""), 2500) }
  return <><button type="button" className={CLS} onClick={copy}>{label}</button><span role="status" className="text-sm font-mono text-white/70 empty:hidden">{said}</span></>
}
export const PrintButton = () => <button type="button" className={CLS} onClick={() => window.print()}>Print</button>
