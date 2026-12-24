import type { ReactNode } from "react"
import { Kicker } from "../ui"

/** A home section: its tag, its heading and its content, on the shared left column. */
export function HomeSection({ id, kicker, title, accent, children }: { id: string; kicker: string; title: string; accent: string; children: ReactNode }) {
  return (
    <section id={id}><div className="home-col"><div className="space-y-8">
      <div className="space-y-4"><Kicker>{kicker}</Kicker>
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-sans font-extrabold text-white text-balance">{title}{" "}<span className="text-red-500">{accent}</span></h2></div>
      {children}
    </div></div></section>
  )
}
