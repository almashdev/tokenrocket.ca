import Link from "next/link"
import { Badge, BTN, BTN_QUIET, Card, Do, Empty, INPUT, Notice, Table, when } from "@/features/portal/ui"
import { CopyText } from "@/features/portal/copy"
import type { Q } from "@/features/portal/types"
import { chainName } from "@/lib/crypto/chains"
import { door } from "@/server/staff-session"

export const metadata = { title: "Wallets" }

interface W { assets: Array<{ code: string; chain: string; symbol: string; name: string; contract: string | null; stable: string | null; confirmations: number; enabled: boolean; offered: boolean }>
  wallets: Array<{ id: string; chain: string; label: string | null; address: string | null; xpub: string | null; next_index: number; active: boolean; created_at: string; created_by: string | null; retired_at: string | null }>
  settings: Record<string, unknown> }
const CHAINS = ["bitcoin", "ethereum", "base", "tron", "solana"]

// Admin: where clients pay. One receiving wallet per network, public addresses only (the database refuses anything that
// looks like a private key or a recovery phrase). On Bitcoin an account xpub or zpub gives every invoice its own address.
// Which coins are offered and how many confirmations each needs. Finance sees the wallets in use under Payments.
export default async function Wallets({ searchParams }: { searchParams: Q }) {
  const [w, q] = await Promise.all([door<W>("admin_read", "wallets", {}), searchParams])
  const active = w.wallets.filter((x) => x.active)
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Wallets</h1>
    <Notice q={q} />
    <p role="note" className="rounded-md border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm font-mono text-amber-100">Paste public receiving addresses only. Never a private key, a seed or recovery phrase, or a key file: nobody at TokenRocket ever needs one here, and the site refuses them. Copy each address from the wallet itself and check the first and last characters.</p>
    <Card title="Receiving wallets in use">{active.length ? <Table head={["Network", "Label", "Address", "Since", ""]} rows={active.map((x) => [chainName(x.chain), x.label ?? "",
      <span key="a" className="break-all">{x.xpub ? `${x.xpub.slice(0, 14)}...${x.xpub.slice(-6)} (a new address per invoice, ${x.next_index} used)` : x.address ? <CopyText value={x.address} label="address" /> : ""}</span>, `${when(x.created_at)}${x.created_by ? `, ${x.created_by}` : ""}`,
      <Do key="r" admin name="wallet_retire" back="/admin/wallets" params={{ id: x.id }}><button data-bm="ghost" className={BTN_QUIET}>Stop using</button></Do>])} /> : <Empty>No wallet yet, so no coin is offered to clients. Add one below.</Empty>}</Card>
    <Card title="Add or replace a wallet">
      <Do admin name="wallet_save" back="/admin/wallets" className="grid gap-3 md:grid-cols-[1fr_2fr_1fr_auto] items-end">
        <label className="text-sm font-mono text-white/70">Network<select name="p.chain" className={INPUT}>{CHAINS.map((c) => <option key={c} value={c} className="bg-gray-900">{chainName(c)}</option>)}</select></label>
        <label className="text-sm font-mono text-white/70">Receiving address<input name="p.address" autoComplete="off" spellCheck={false} className={INPUT} /></label>
        <label className="text-sm font-mono text-white/70">Label (optional)<input name="p.label" className={INPUT} /></label>
        <button data-bm="primary" className={BTN}>Save</button>
        <label className="text-sm font-mono text-white/70 md:col-span-4">Bitcoin only, instead of one address: the account xpub or zpub (each invoice gets its own address; set your wallet's gap limit to 200 so it sees them all)<input name="p.xpub" autoComplete="off" spellCheck={false} className={INPUT} /></label>
      </Do>
      <p className="text-xs font-mono text-white/50">Saving a network that has a wallet replaces it. The old one is kept on record and transfers still on their way to it are matched by hand under Payments.</p>
    </Card>
    <Card title="Coins">
      <Table head={["Coin", "Network", "Contract", "Offered", "Confirmations", ""]} rows={w.assets.map((a) => [`${a.symbol} (${a.name})`, chainName(a.chain), <span key="c" className="break-all text-white/60">{a.contract ?? "native coin"}</span>,
        <Badge key="o" tone={a.offered ? "ok" : "muted"}>{a.offered ? "offered" : a.enabled ? "no wallet" : "off"}</Badge>,
        <Do key="s" admin name="asset_save" back="/admin/wallets" params={{ code: a.code }} className="flex gap-2 items-center">
          <input name="p.confirmations" defaultValue={String(a.confirmations)} aria-label={`Confirmations for ${a.symbol} on ${chainName(a.chain)}`} inputMode="numeric" className={`${INPUT} w-20`} />
          <select name="p.enabled" defaultValue={String(a.enabled)} aria-label={`Offer ${a.symbol} on ${chainName(a.chain)}`} className={`${INPUT} w-24`}><option value="true" className="bg-gray-900">On</option><option value="false" className="bg-gray-900">Off</option></select>
          <button data-bm="ghost" className={BTN_QUIET}>Save</button></Do>, ""])} />
      <p className="text-xs font-mono text-white/50">Rate hold, late-payment watch and tolerances are in <Link href="/admin/settings?section=crypto" className="underline text-white/80">Settings, Crypto payments</Link>.</p>
    </Card>
    {w.wallets.some((x) => !x.active) && <Card title="Wallets no longer used"><Table head={["Network", "Label", "Address", "Retired"]} rows={w.wallets.filter((x) => !x.active).map((x) => [chainName(x.chain), x.label ?? "", <span key="a" className="break-all">{x.address ?? "xpub"}</span>, when(x.retired_at)])} /></Card>}
  </>)
}
