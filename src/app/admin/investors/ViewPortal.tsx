import { ViewAs } from '@/features/account/ViewBar';
import { BTN_QUIET, Card } from '@/features/portal/ui';

/** The portal as one investor sees it, read only (0165). Beside the kit's People list, which every brand shares. */
export const ViewPortal = ({ people }: { people: Array<{ id: string; name: string; email: string; status: string }> }) => {
  const open = people.filter((p) => p.status === 'active');
  return open.length ? (
    <Card title="View as an investor"><p className="mb-3 text-sm text-white/70">Opens the portal as that person sees it, for 30 minutes. You can look, not change, and nothing is marked as read.</p>
      <ul className="space-y-2">{open.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 break-words text-sm text-white">{p.name} <span className="text-white/60">{p.email}</span></span><ViewAs id={p.id} kind="investor" name={p.name} className={BTN_QUIET} /></li>)}</ul></Card>) : null;
};
