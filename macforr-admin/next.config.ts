import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.1.49', 'bbrouter'],
  // Hide the Next.js Dev Tools / "Compiling..." indicator in development
  devIndicators: false,
  // Same as live: never skip TypeScript errors during build
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
