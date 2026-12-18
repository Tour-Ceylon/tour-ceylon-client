import type { NextConfig } from "next";
import path from "path";

// Addresses other devices on your network use to reach `npm run dev:lan` (this PC's LAN IP).
// Add more with NEXT_DEV_ORIGINS=192.168.1.20,192.168.1.21 in .env.local.
const lanDevOrigins = ["192.168.1.13", ...(process.env.NEXT_DEV_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean) ?? [])];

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
    ],
  },
};

export default nextConfig;
