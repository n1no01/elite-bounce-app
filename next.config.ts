import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* ostale konfiguracijske opcije */
  reactCompiler: true,

  // Stari Ghost blog (blog.elitebounce.fit) trajno vodi na /blog. Poddomena mora pokazivati na ovaj Vercel projekat.
  async redirects() {
    const blogHost = [{ type: 'host' as const, value: 'blog.elitebounce.fit' }]
    return [
      { source: '/rss', has: blogHost, destination: 'https://elitebounce.fit/blog/rss.xml', permanent: true },
      { source: '/sitemap.xml', has: blogHost, destination: 'https://elitebounce.fit/sitemap.xml', permanent: true },
      { source: '/tag/:path*', has: blogHost, destination: 'https://elitebounce.fit/blog', permanent: true },
      { source: '/page/:path*', has: blogHost, destination: 'https://elitebounce.fit/blog', permanent: true },
      { source: '/o-nama', has: blogHost, destination: 'https://elitebounce.fit', permanent: true },
      { source: '/gostujuci-tekst', has: blogHost, destination: 'https://elitebounce.fit/blog', permanent: true },
      { source: '/', has: blogHost, destination: 'https://elitebounce.fit/blog', permanent: true },
      { source: '/:slug', has: blogHost, destination: 'https://elitebounce.fit/blog/:slug', permanent: true },
    ]
  },

  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "digitalpress.fra1.cdn.digitaloceanspaces.com" },
      { protocol: "https", hostname: "images.pexels.com" },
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