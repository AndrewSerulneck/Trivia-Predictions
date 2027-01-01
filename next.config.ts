import type { NextConfig } from "next";
import path from "node:path";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // Strict mode double-invokes effects in dev, making the UI feel choppy.
  // Keep it off locally; CI/production builds use strict mode via next build.
  reactStrictMode: !isDev,
  outputFileTracingRoot: path.join(__dirname),
  // A native module: draws the bars' posts on the server (lib/promo/server/renderPromoJpeg.ts).
  serverExternalPackages: ["@napi-rs/canvas"],
  // Old Catchphrase addresses (renamed Snatchphrase, 2026-12; docs/snatchphrase-rename-plan.md D5). The API is a rewrite,
  // not a redirect, so a phone still on the old page keeps its POST body. Remove both ~2027-01-22 (Phase R).
  async redirects() {
    return [
      { source: "/catchphrase", destination: "/snatchphrase", permanent: true },
      // The Venue Display page moved into Account Settings (docs/partner-dashboard-cleanup-plan.md Phase 5). Permanent:
      // sent emails and bookmarks use the old address. Exact path only: /owner/display/connect is the page TVs' QR
      // codes open and must never redirect.
      { source: "/owner/display", destination: "/owner/account?open=tvs", permanent: true },
    ];
  },
  async rewrites() {
    return [{ source: "/api/catchphrase/:path*", destination: "/api/snatchphrase/:path*" }];
  },
  async headers() {
    return [
      {
        // Immutable by name: logo changes must ship under a new file name (see scripts/optimize-brand-logo.cjs).
        source: "/brand/web/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Share to social sounds (lib/promo/promoSounds.ts): immutable by name, a changed sound ships
        // under a new file name (-v2). docs/partner-social-promo-plan.md §4.2.
        source: "/promo/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Live Trivia pictures: the name is a hash of the picture, so a changed one has a new name
        // (scripts/build-question-media.mjs).
        source: "/question-media/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Versioned font/CSS/license assets; replacements use new filenames.
        source: "/fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // The face tracker for the funny selfie filters: our own copy, immutable by folder (public/face/v1/README.md).
        // The policy governs the tracker's worker: it may contact this site only, so the library's usage reports to
        // Google never leave the phone (docs/funny-selfie-filters-plan.md G11, T1). Never loosen it.
        source: "/face/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
          },
        ],
      },
      {
        source: "/info",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      },
      {
        source: "/info/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
