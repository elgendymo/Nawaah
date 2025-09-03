const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
    qualities: [25, 50, 75, 100]
  },
  trailingSlash: false,
  outputFileTracingRoot: path.join(__dirname, '..'), // Fix lockfile warning
  typescript: {
    ignoreBuildErrors: true, // allow build despite type errors in preview
  },
  eslint: {
    ignoreDuringBuilds: false, // Enable ESLint error checking for security
  },
  experimental: {},
  cleanDistDir: true,
  productionBrowserSourceMaps: true,
  // Environment variables
  env: {
    CUSTOM_KEY: 'value',
  },
  // Add security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: process.env.NODE_ENV === 'production' ? 'DENY' : 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
        ],
      },
      {
        source: '/api/(.*)',
        headers: [
          {
            key: 'Access-Control-Allow-Credentials',
            value: 'true',
          },
          {
            key: 'Access-Control-Allow-Origin',
            value:
              process.env.NODE_ENV === 'production'
                ? 'https://nawaah.vercel.app'
                : `http://localhost:${process.env.PORT || 3000}`,
          },
          {
            key: 'Access-Control-Allow-Methods',
            value: 'GET,POST,PUT,DELETE,OPTIONS',
          },
          {
            key: 'Access-Control-Allow-Headers',
            value: 'Content-Type,Authorization,X-CSRF-Token',
          },
        ],
      },
    ];
  },
  // Add rewrites for API compatibility
  async rewrites() {
    return [
      {
        source: '/health',
        destination: '/api/health',
      },
    ];
  },
}

module.exports = nextConfig
