import { fileStaff } from '@/server/mobile-views/staff-files';
import { mobileDoor } from '@/server/mobile-views/staff-auth';
import { servePhoto, type MyPage } from '@/server/personal-page';

// A person's own photo, also before the page is published: the web session, or the app's 5-minute signed link.
export const dynamic = 'force-dynamic';
export async function GET(req: Request): Promise<Response> {
  const s = await fileStaff(req);
  const my = s && await mobileDoor<MyPage>(s, 'staff_read', 'my_page').catch(() => null);
  return servePhoto(my?.page?.photo_key, 'private, no-store');
}
