/** @type {import('next').NextConfig} */
const nextConfig = {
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
