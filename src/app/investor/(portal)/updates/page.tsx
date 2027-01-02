import { InvestorFrame, InvestorUpdates } from '@almash/kit/investor/ui';
import { BUSINESS, investorFeedItems, markNoticesRead, requireInvestor } from '@/server/investor';

export const metadata = { title: 'Updates', robots: { index: false, follow: false } };
export default async function InvestorUpdatesPage() {
  const s = await requireInvestor(), { me } = s;
  await markNoticesRead(s);
  return <InvestorFrame business={BUSINESS} me={s.view ? me : { ...me, unread: 0 }} current="updates"><InvestorUpdates business={BUSINESS} me={me} feed={investorFeedItems()} /></InvestorFrame>;
}
