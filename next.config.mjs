/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  transpilePackages: ['@almash/kit'],
  serverExternalPackages: ['postgres'],
  images: { unoptimized: true },
  // a document to sign (up to 15 MB) passes the proxy whole; without this Next cuts a body at 10 MB
  experimental: { proxyClientMaxBodySize: '20mb' },
  outputFileTracingRoot: import.meta.dirname,
  // the grid's place data (kit world-places) is read from disk at run time, so the build must carry it to these routes (REQ-071)
  outputFileTracingIncludes: Object.fromEntries([...new Set(['/services/[slug]/[chain]/[...rest]', '/cost/[service]/[chain]/[...rest]', '/compare/[...slug]', '/in', '/in/[place]', '/sitemap.xml', '/sitemaps/[file]', '/crypto', '/crypto/[coin]/[[...rest]]', '/crypto-list/[letter]', '/playbooks/[slug]'])].map((r) => [r, ['./node_modules/@almash/kit/data/world-places/*', './node_modules/@almash/kit/data/crypto-coins/*', './node_modules/@almash/kit/data/place-data/census.json']])),
  // REQ-080: the coin pages also read the shared coin list (kit crypto-coins) from disk at run time
  // the store app's universal links and app links files (src/app/api/app-links, 404 until the store ids are set)
  // the messages on projects are in the inbox now (0154): old links and bookmarks still lead to them
  async redirects() { return [{ source: '/staff/messages', destination: '/staff/inbox', permanent: false }]; },
  async rewrites() {
    return [
      // the Search Console and Bing verification slot (kit 0.1.7)
      { source: '/:file(google[0-9a-z]+\\.html)', destination: '/api/site-verification/:file' },
      { source: '/BingSiteAuth.xml', destination: '/api/site-verification/BingSiteAuth.xml' },
      { source: '/.well-known/apple-app-site-association', destination: '/api/app-links/apple' },
      { source: '/apple-app-site-association', destination: '/api/app-links/apple' },
      { source: '/.well-known/assetlinks.json', destination: '/api/app-links/android' }
    ];
  }
};
export default nextConfig;
