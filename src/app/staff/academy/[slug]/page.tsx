import '@almash/kit/learn/learn.css';
import { cache } from 'react';
import { learnError, type StudySection } from '@almash/kit/learn';
import { LearnNotice, StudyView } from '@almash/kit/learn/ui';
import { requireStaff } from '@/server/staff-session';
import { learn, LEARN } from '@/features/learn/server';
import { learnQuiz, learnSeen } from '@/features/learn/actions';

const read = cache(async (staffId: string, slug: string) => learn.section(staffId, slug));
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, staff] = await Promise.all([params, requireStaff()]);
  return { title: (await read(staff.id, slug).catch(() => null))?.title ?? 'Academy lesson' };
}
export default async function AcademySectionPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ error?: string }> }) {
  const staff = await requireStaff();
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  let section: StudySection | null = null; let refused: string | null = null;
  try { section = await read(staff.id, slug); } catch (e) { refused = learnError(e); }
  if (!section) return <div className="lr"><p><a href={LEARN.academy}>Academy</a></p><h1 className="lr-h1">Not open yet</h1><LearnNotice error={refused} /></div>;
  return <StudyView section={section} base={LEARN.academy} quiz={learnQuiz} seen={learnSeen} error={sp.error} />;
}
