/** @type {import('next').NextConfig} */
const nextConfig = {
  // Configure for Netlify deployment
  images: {
    unoptimized: true
  },
  // Remove static export for full Next.js features on Netlify
  // output: 'export', // Commented out for Netlify deployment
  // Disable trailing slash to prevent routing conflicts
  trailingSlash: false,
  // Explicitly disable Pages Router features
  experimental: {
    missingSuspenseWithCSRBailout: false,
  },
  // Ensure clean build output
  cleanDistDir: true,
}

module.exports = nextConfig
