import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // UploadThing serves venue images from these hosts; local placeholder
    // artwork lives in /public and needs no configuration.
    remotePatterns: [
      { protocol: "https", hostname: "utfs.io", pathname: "/f/**" },
      { protocol: "https", hostname: "*.ufs.sh", pathname: "/f/**" },
    ],
  },
  experimental: {
    serverActions: {
      // Venue metadata forms are small; images are uploaded through UploadThing.
      bodySizeLimit: "2mb",
    },
  },
};

export default nextConfig;
