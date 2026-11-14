import '@almash/kit/learn/learn.css';
import { AcademyHomeView } from '@almash/kit/learn/ui';
import { requireStaff } from '@/server/staff-session';
import { learn, LEARN } from '@/features/learn/server';

export const metadata = { title: 'Academy' };
export default async function AcademyPage() {
  const staff = await requireStaff();
  return <AcademyHomeView home={await learn.home(staff.id)} base={LEARN.academy} setup={LEARN.setup} />;
}
