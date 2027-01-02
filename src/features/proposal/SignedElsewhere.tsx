import { BTN_QUIET, INPUT } from "@/features/portal/look"

const label = "block text-sm font-mono text-white/70"
/** For an Admin: the client signed on paper or in another service. The day, the reason and the signed copy go with it. */
export function SignedElsewhere({ proposalId, back, today }: { proposalId: string; back: string; today: string }) {
  return (
    <details id="signed-another-way" className="scroll-mt-20"><summary className="cursor-pointer min-h-11 content-center text-sm font-mono text-white/80 underline">The client signed it another way</summary>
      <form method="post" action="/api/admin/signed-copy" encType="multipart/form-data" className="mt-2 space-y-3">
        <input type="hidden" name="proposal_id" value={proposalId} /><input type="hidden" name="back" value={back} />
        <p className="text-sm font-mono text-white/70">It then counts as signed everywhere, the client gets an email, and the link to sign online stops.</p>
        <div className="grid gap-3 sm:grid-cols-2"><label className={label}>Day it was signed<input type="date" name="signed_on" max={today} required className={INPUT} /></label>
          <label className={label}>Signed copy, a PDF up to 20 MB<input type="file" name="file" accept="application/pdf" required className={`${INPUT} py-2`} /></label></div>
        <label className={label}>Why it was signed another way<input name="why" required minLength={5} maxLength={500} className={INPUT} /></label>
        <button data-bm="ghost" className={BTN_QUIET}>Mark it as signed</button>
      </form></details>)
}
