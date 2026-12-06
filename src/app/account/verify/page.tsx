import { BOX, BTN, H1 } from "@/features/account/ui"
import { signInWithLink } from "@/server/actions/client"

// The emailed link opens this page; the button signs in. A mail scanner that opens the link does not use it up.
export default async function Verify({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const t = (await searchParams).t ?? ""
  return (<>
    <h1 className={H1}>Sign in</h1>
    <section className={BOX}>
      <p className="font-mono text-white/80 text-sm">Press the button to finish signing in to your TokenRocket client account.</p>
      <form action={signInWithLink}><input type="hidden" name="t" value={t} /><button data-bm="primary" className={BTN}>Sign in now</button></form>
    </section>
  </>)
}
