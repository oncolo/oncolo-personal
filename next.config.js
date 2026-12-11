module.exports = {
  reactStrictMode: true,
  compress: true,
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
    remotePatterns: [
      { protocol: "https", hostname: "nangxwmjehrvvzpgzpye.supabase.co" },
    ],
  },
  experimental: {
    serverComponentsExternalPackages: ["exceljs", "docx", "@supabase/supabase-js"],
  },
  async headers() {
    return [
      {
        source: "/images/(.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/_next/static/(.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};
