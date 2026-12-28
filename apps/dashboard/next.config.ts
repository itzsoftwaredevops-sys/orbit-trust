import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async redirects() {
    return process.env.VERCEL === '1' || process.env.ORBIT_JUDGE_MODE === '1'
      ? [{ source: '/login', destination: '/', permanent: false }]
      : [];
  },
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ['@stellar/stellar-sdk'],
  transpilePackages: ['@orbit-trust/sdk', '@orbit-trust/api-client', '@orbit-trust/shared'],
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
