import '@almash/kit/lens/lens.css';
import { LensPanel } from '@almash/kit/lens';
import { Card } from '@/features/portal/ui';
import { requireStaff } from '@/server/staff-session';

// Admin > Lens (REQ-103, kit 0.41.0): where people click and get stuck on the public pages, replays, heat maps, visits from AI
// answer engines, and a Watch page on a live visitor. Only visitors who accepted analytics; nothing typed is kept.
export const metadata = { title: 'Lens', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default async function LensPage() {
  await requireStaff(true);
  return (<>
    <h1 className="text-2xl font-sans font-extrabold text-white">Lens</h1>
    <p className="text-sm text-white/70">Where people click, where they get stuck and how far they read on the public pages. Watch a live visitor&apos;s page.</p>
    <Card title="Lens"><LensPanel admin /></Card>
  </>);
}
