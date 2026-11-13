/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  transpilePackages: ['@almash/kit'],
  serverExternalPackages: ['postgres'],
  images: { unoptimized: true },
  outputFileTracingRoot: import.meta.dirname,
  // the store app's universal links and app links files (src/app/api/app-links, 404 until the store ids are set)
  async rewrites() {
    return [
      { source: '/.well-known/apple-app-site-association', destination: '/api/app-links/apple' },
      { source: '/apple-app-site-association', destination: '/api/app-links/apple' },
      { source: '/.well-known/assetlinks.json', destination: '/api/app-links/android' }
    ];
  }
};
export default nextConfig;
