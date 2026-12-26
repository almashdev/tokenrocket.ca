import 'server-only';
import { earnedPages } from '@almash/kit/seo';
import { rpc } from '@/lib/db/repo';

/** Pages people found in search (almash REQ-112, app.seo_earned): the gate that keeps weak pages out of search never hides them. */
export const found = earnedPages({ load: () => rpc<string[]>('seo_earned_paths') });
