import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.1.49', 'bbrouter'],
  // Hide the Next.js Dev Tools / "Compiling..." indicator in development
  devIndicators: false,
};

export default nextConfig;
