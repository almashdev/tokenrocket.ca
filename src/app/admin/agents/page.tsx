import { AgentsPage } from '@/features/agents/AgentsPage';

export const metadata = { title: 'Agents', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  return <AgentsPage admin q={await searchParams} />;
}
