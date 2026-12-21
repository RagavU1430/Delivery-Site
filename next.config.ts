import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The project lives inside a synced OneDrive folder; pin the root so Next
  // does not walk up to unrelated lockfiles and slow down file tracing.
  outputFileTracingRoot: path.resolve(process.cwd()),
  serverExternalPackages: ["@supabase/supabase-js", "@supabase/ssr", "nodemailer"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
