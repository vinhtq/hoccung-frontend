import type { NextConfig } from "next";

// The browser talks only to this origin: /api/v1/* is proxied to the FastAPI backend, so there
// is no CORS and the session cookie (httpOnly) stays first-party. HOCCUNG_API_URL is server-side only.
const api = process.env.HOCCUNG_API_URL ?? "http://localhost:8000";

const config: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  // Streamed tutor replies (SSE) must not be buffered or compressed by the proxy.
  compress: false,
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${api}/v1/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default config;
