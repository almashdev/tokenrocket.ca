/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  transpilePackages: ['@almash/kit'],
  serverExternalPackages: ['postgres'],
  images: { unoptimized: true },
  outputFileTracingRoot: import.meta.dirname
};
export default nextConfig;
