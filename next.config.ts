import type { NextConfig } from "next";
import path from "path";

// Addresses other devices on your network use to reach `npm run dev:lan` (this PC's LAN IP).
// Add more with NEXT_DEV_ORIGINS=192.168.1.20,192.168.1.21 in .env.local.
const lanDevOrigins = ["192.168.1.13", ...(process.env.NEXT_DEV_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean) ?? [])];

// Listing photos are served from Cloudflare R2. Any *.r2.dev address works out of the box; once a custom domain fronts
// the bucket (for example media.example.com), set NEXT_PUBLIC_MEDIA_HOST to that hostname in the client's environment.
const mediaHost = process.env.NEXT_PUBLIC_MEDIA_HOST?.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: lanDevOrigins,
  outputFileTracingRoot: path.join(process.cwd()),
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
  images: {
    qualities: [75, 85],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "**.r2.dev",
      },
      ...(mediaHost ? [{ protocol: "https" as const, hostname: mediaHost }] : []),
    ],
  },
};

export default nextConfig;
