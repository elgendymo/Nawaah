/** @type {import('next').NextConfig} */
const nextConfig = {
  // Configure for Netlify deployment
  output: 'export',
  distDir: 'out',
  images: {
    unoptimized: true
  },
  // Disable trailing slash to prevent routing conflicts
  trailingSlash: false,
  // Ensure clean build output
  cleanDistDir: true,
}

module.exports = nextConfig
