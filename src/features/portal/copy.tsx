"use client"

import { useState } from "react"
import { Check, Copy as CopyIcon } from "lucide-react"

/** An email address may break after its @, before it breaks anywhere else. */
const Broken = ({ value }: { value: string }) => { const at = value.indexOf("@"); return at < 1 ? value : <>{value.slice(0, at + 1)}<wbr />{value.slice(at + 1)}</> }
/** A reference, an address or a hash with a button that copies it whole. `children` is what is shown when it is shortened. */
export function CopyText({ value, label, children }: { value: string; label: string; children?: React.ReactNode }) {
  const [done, setDone] = useState(false)
  const Icon = done ? Check : CopyIcon
  return (
    <span className="inline-flex items-center gap-1 max-sm:gap-0 max-w-full"><span className={`min-w-0 wrap-anywhere ${value.includes("@") ? "sm:min-w-[20ch]" : ""}`}>{children ?? <Broken value={value} />}</span>
      <button type="button" aria-label={done ? `The ${label} is copied` : `Copy the ${label}`} className="shrink-0 inline-grid place-items-center size-11 sm:size-7 -my-3 sm:-my-1 rounded text-white/70 hover:text-white hover:bg-white/10"
        onClick={() => { void navigator.clipboard?.writeText(value).then(() => { setDone(true); window.setTimeout(() => setDone(false), 2000) }).catch(() => undefined) }}><Icon size={14} aria-hidden="true" /></button>
    </span>)
}
