import { NextResponse } from 'next/server';
import { searchItems } from '@/features/search/items';
import { site } from '@/lib/site';

// The public search list: no cookies, no personal data, cached for a minute.
export async function GET() {
  const s = await site();
  return NextResponse.json({ items: searchItems(s) }, { headers: { 'cache-control': 'public, max-age=60, s-maxage=60' } });
}
