/** @type {import('next').NextConfig} */
const nextConfig = {
  // Produces a self-contained server in .next/standalone, which keeps the Docker image small.
  output: 'standalone',
  poweredByHeader: false,
};

export default nextConfig;
