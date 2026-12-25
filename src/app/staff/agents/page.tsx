import { AgentsPage } from '@/features/agents/AgentsPage';

export const metadata = { title: 'Your agent', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  return <AgentsPage q={await searchParams} />;
}
