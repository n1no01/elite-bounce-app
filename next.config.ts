import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* ostale konfiguracijske opcije */
  reactCompiler: true,

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "img.youtube.com",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
      },
    ],
  },

  // bodySizeLimit je vraćen na podrazumijevanu vrijednost (1MB): forme šalju samo tekst/YouTube URL,
  // a veliki limit olakšava DoS napade.
};

export default nextConfig;