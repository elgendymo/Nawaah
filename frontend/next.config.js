/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Ensure App Router is properly configured
    appDir: true,
  },
  // Disable static optimization for pages that might be causing issues
  output: 'standalone',
  // Configure SWC properly
  swcMinify: true,
  // Ensure proper static generation
  trailingSlash: false,
  // Configure image optimization for Netlify
  images: {
    unoptimized: true
  },
  // Environment variables configuration
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_FRONTEND_URL: process.env.NEXT_PUBLIC_FRONTEND_URL,
  },
  // Configure build output for Netlify
  distDir: '.next'
}

module.exports = nextConfig
