import { BOX, H1 } from "@/features/account/ui"
import { deleteConfirm } from "@/server/actions/client"

// The emailed Delete my account link opens this page; the button deletes the account (a mail scanner that opens the link
// does not use it up). The token is the key: the client may not be signed in on this device. The app opens the same link.
export default async function DeleteAccount({ searchParams }: { searchParams: Promise<{ t?: string; error?: string }> }) {
  const q = await searchParams
  return (<>
    <h1 className={H1}>Delete your account</h1>
    {q.error && <p role="alert" className="rounded-md border border-red-600/40 bg-red-600/10 px-4 py-3 text-sm font-mono text-red-200">{q.error.slice(0, 300)}</p>}
    <section className={BOX}>
      <p className="font-mono text-white/80 text-sm">Press the button to delete your TokenRocket client account now. You are signed out on every device. This cannot be undone.</p>
      <form action={deleteConfirm}><input type="hidden" name="t" value={q.t ?? ""} /><button data-bm="primary" className="inline-flex items-center justify-center min-h-11 px-5 rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-sans font-semibold">Delete my account now</button></form>
    </section>
  </>)
}
