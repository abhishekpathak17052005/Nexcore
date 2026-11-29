import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typedRoutes: false,
  output: 'standalone',
  async rewrites() {
    const backendUrl = process.env.BACKEND_URL ?? 'http://127.0.0.1:5000';
    return [
      {
        source: '/api/trpc/:path*',
        destination: `${backendUrl}/api/trpc/:path*`,
      },
    ];
  },
  experimental: {
    externalDir: true,
  },
};

export default nextConfig;
