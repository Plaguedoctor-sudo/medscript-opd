import type { NextConfig } from "next";

const securityHeaders = [
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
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
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "X-XSS-Protection",
    value: "1; mode=block",
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin",
  },
  {
    key: "Cross-Origin-Resource-Policy",
    value: "same-origin",
  },
  {
    key: "Content-Security-Policy",
    value:
      process.env.NODE_ENV === "production"
        ? "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; worker-src 'self' blob:;"
        : "default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; worker-src 'self' blob:;",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  allowedDevOrigins: [
    "localhost:3000",
    "127.0.0.1:3000",
    "localhost",
    "127.0.0.1",
  ],
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },
  async rewrites() {
    return [
      {
        source: "/certificates",
        destination: "/certificate",
      },
      {
        source: "/certificates/:id*",
        destination: "/certificate/:id*",
      },
      {
        source: "/medical-certificate/:id*",
        destination: "/certificate/:id*",
      },
      {
        source: "/medical-certificates/:id*",
        destination: "/certificate/:id*",
      },
      {
        source: "/indents",
        destination: "/requisitions",
      },
      {
        source: "/indents/:id*",
        destination: "/requisitions/:id*",
      },
      {
        source: "/indent",
        destination: "/requisitions",
      },
      {
        source: "/indent/:id*",
        destination: "/requisitions/:id*",
      },
      {
        source: "/requisition",
        destination: "/requisitions",
      },
      {
        source: "/requisition/:id*",
        destination: "/requisitions/:id*",
      },
      {
        source: "/consultation",
        destination: "/prescription/new",
      },
      {
        source: "/consultation/new",
        destination: "/prescription/new",
      },
      {
        source: "/consultations",
        destination: "/",
      },
      {
        source: "/consultations/new",
        destination: "/prescription/new",
      },
      {
        source: "/prescriptions",
        destination: "/",
      },
      {
        source: "/prescriptions/new",
        destination: "/prescription/new",
      },
      {
        source: "/new-consultation",
        destination: "/prescription/new",
      },
      {
        source: "/rx",
        destination: "/prescription/new",
      },
      {
        source: "/rx/new",
        destination: "/prescription/new",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/(api|patient|prescription|reports|settings|appointments|inventory|ipd|labs|billing)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate, proxy-revalidate",
          },
          {
            key: "Pragma",
            value: "no-cache",
          },
          {
            key: "Expires",
            value: "0",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
