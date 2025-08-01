/** @type {import('next').NextConfig} */
const nextConfig = {
  // Minimal configuration for Netlify deployment
  images: {
    unoptimized: true
  },
  // Disable static optimization to prevent 404 generation issues
  output: 'export',
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
}

module.exports = nextConfig
