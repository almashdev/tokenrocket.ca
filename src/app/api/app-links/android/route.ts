import { env } from '@/lib/env';
import { androidAssetLinks } from '@/lib/native/shell';

// ported from carmacars web/src/app/api/app-links/android/route.ts
// /.well-known/assetlinks.json (next.config.mjs rewrites it here): the Android app's verified app links and shared
// sign-in. Needs the SHA-256 fingerprints of the app's signing keys (APP_ANDROID_CERT_SHA256); until then, 404.
export const dynamic = 'force-dynamic';

export function GET(): Response {
  const body = androidAssetLinks(env.raw('APP_ANDROID_CERT_SHA256'));
  if (!body) return new Response('Not found', { status: 404 });
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' } });
}
