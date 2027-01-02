import 'server-only';
import type { BrandChat } from '@almash/kit/chat';
import { sharedRead } from '@almash/kit/db';
import { tokenRocketChat } from '@/features/chat/brand';
import { rpc } from '@/lib/db/repo';
import { site } from '@/lib/site';

/** What the website's assistant knows: the site's own data, and the answers of our team that an Admin allowed on the website. */
export async function brandChat(): Promise<BrandChat> {
  const [s, known] = await Promise.all([site(), sharedRead('site_knowledge', () => rpc<NonNullable<BrandChat['known']>>('site_knowledge'))]);
  return tokenRocketChat(s, known);
}
