/** @type {import('next').NextConfig} */
const nextConfig = {
  // Configure for pure App Router without Pages Router compatibility
  images: {
    unoptimized: true
  },
  // Use static export to avoid server-side rendering conflicts
  output: 'export',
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
