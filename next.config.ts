import type { NextConfig } from "next";

const BASE_CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: https:",
  "connect-src 'self' https: wss:",
  "frame-src 'self' https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

const INTERNAL_CSP = [
  ...BASE_CSP_DIRECTIVES,
  "frame-ancestors 'none'",
].join("; ");

const EMBED_CSP = [
  ...BASE_CSP_DIRECTIVES,
  "frame-ancestors *",
].join("; ");

const COMMON_SECURITY_HEADERS = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), display-capture=(self), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "standalone",
  async headers() {
    return [
      {
        // Public embeddable booking widget routes allow iframe embedding
        source: "/meet/:path*",
        headers: [
          ...COMMON_SECURITY_HEADERS,
          { key: "Content-Security-Policy", value: EMBED_CSP },
        ],
      },
      {
        // All internal workspace, API, and room routes block clickjacking
        source: "/((?!meet(?:/|$)).*)",
        headers: [
          ...COMMON_SECURITY_HEADERS,
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: INTERNAL_CSP },
        ],
      },
    ];
  },
};

export default nextConfig;
