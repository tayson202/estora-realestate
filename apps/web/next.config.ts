import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  transpilePackages: ['@estora/design-system', '@estora/shared-types'],
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion', 'clsx', 'tailwind-merge'],
  },
  images: {
    unoptimized: true,
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 31536000,
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'http', hostname: '127.0.0.1' },
      { protocol: 'https', hostname: '**' },
    ],
  },
  rewrites: async () => {
    // On Vercel, top-level vercel.json rewrites route /api/* and /uploads/* to the `api` service.
    // Outside Vercel, proxy relative /api/* and /uploads/* calls to local/bound FastAPI when NEXT_PUBLIC_API_URL is unset.
    if (process.env.VERCEL || process.env.NEXT_PUBLIC_API_URL) {
      return [];
    }
    const targetBase = (process.env.API_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
    return [
      { source: '/api/:path*', destination: `${targetBase}/api/:path*` },
      { source: '/uploads/:path*', destination: `${targetBase}/uploads/:path*` },
    ];
  },
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-XSS-Protection', value: '1; mode=block' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload',
        },
        {
          key: 'Content-Security-Policy',
          value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "font-src 'self' https://fonts.gstatic.com data:",
            "img-src 'self' data: blob: http://localhost:8000 http://127.0.0.1:8000 https:",
            "media-src 'self' blob: https:",
            "worker-src 'self' blob:",
            "connect-src 'self' http://localhost:8000 http://127.0.0.1:8000 https:",
            "frame-src 'self'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
          ].join('; '),
        },
      ],
    },
    {
      source: '/images/:path*',
      headers: [
        { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
      ],
    },
    {
      source: '/videos/:path*',
      headers: [
        { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
      ],
    },
  ],
};

export default nextConfig;
