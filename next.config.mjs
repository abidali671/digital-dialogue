import bundleAnalyzer from "@next/bundle-analyzer";
import { withPayload } from "@payloadcms/next/withPayload";
import { HELD_MONEY_ONLINE_PATHS } from "./src/lib/removed-urls.js";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

/**
 * Public origin of the Payload media bucket, when files are
 * served straight from it. Without S3_PUBLIC_URL, Payload serves media from
 * /api/media/file on this site, which 'self' already allows.
 */
const mediaUrl = process.env.S3_PUBLIC_URL ? new URL(process.env.S3_PUBLIC_URL) : null;
const mediaOrigin = mediaUrl ? ` ${mediaUrl.origin}` : "";

/**
 * Security headers for crawl audits and browser hardening.
 * CSP allows Next.js, Payload media, Formspree, Google Analytics, and Google AdSense.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self' https://formspree.io",
  `img-src 'self' data: blob:${mediaOrigin} https://pagead2.googlesyndication.com https://*.googlesyndication.com https://www.google.com https://www.gstatic.com https://www.google-analytics.com https://www.googletagmanager.com`,
  "font-src 'self' data: https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://pagead2.googlesyndication.com https://www.googletagservices.com https://www.google.com https://www.gstatic.com https://adservice.google.com https://www.googletagmanager.com https://fundingchoicesmessages.google.com https://*.adtrafficquality.google",
  "connect-src 'self' https://formspree.io https://pagead2.googlesyndication.com https://*.googlesyndication.com https://www.google.com https://googleads.g.doubleclick.net https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com",
  "frame-src 'self' https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://www.google.com https://www.googletagmanager.com",
  "upgrade-insecure-requests",
].join("; ");

const scriptHosts =
  "https://pagead2.googlesyndication.com https://*.googlesyndication.com https://www.googletagservices.com https://www.google.com https://www.gstatic.com https://adservice.google.com https://www.googletagmanager.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com";

const cspReportOnly = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self' https://formspree.io",
  `img-src 'self' data: blob:${mediaOrigin} https://*.googlesyndication.com https://www.google.com https://*.google.com https://www.gstatic.com https://*.google-analytics.com https://www.googletagmanager.com https://*.doubleclick.net https://*.adtrafficquality.google`,
  "font-src 'self' data: https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  `script-src 'self' 'unsafe-inline' ${scriptHosts}`,
  "connect-src 'self' https://formspree.io https://*.googlesyndication.com https://www.google.com https://*.doubleclick.net https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com",
  "frame-src 'self' https://*.doubleclick.net https://tpc.googlesyndication.com https://*.googlesyndication.com https://www.google.com https://www.googletagmanager.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com",
  "worker-src 'self' blob:",
  "report-uri /api/csp-report",
].join("; ");

/**
 * Typo alias that already 308s to the freelancing hub.
 * It is not in the removal audit, so this redirect stays.
 */
const DESIGN_CREATIVITY_ALIAS = ["design-creativity"];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  htmlLimitedBots: /.*/,
  experimental: {
    // The site and the Payload admin each have a root layout, so unmatched
    // URLs get their 404 from src/app/global-not-found.tsx.
    globalNotFound: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 828, 1200],
    imageSizes: [128, 256, 384],
    // Keep resized copies for a day, so the server does not redo them every few hours.
    minimumCacheTTL: 86400,
    remotePatterns: mediaUrl
      ? [
          {
            protocol: /** @type {"http" | "https"} */ (mediaUrl.protocol.replace(":", "")),
            hostname: mediaUrl.hostname,
            port: mediaUrl.port,
          },
        ]
      : [],
  },
  async redirects() {
    const freelancing = "/blogs/freelancing";
    // Permanent is 308. These rules run before src/proxy.ts, so gone URLs
    // must not be listed here or they would never reach the 410 response.
    const aliasRedirects = DESIGN_CREATIVITY_ALIAS.flatMap((slug) => [
      {
        source: `/blogs/${slug}`,
        destination: freelancing,
        permanent: true,
      },
      {
        source: `/blogs/${slug}/:path*`,
        destination: freelancing,
        permanent: true,
      },
    ]);
    const heldRedirects = HELD_MONEY_ONLINE_PATHS.map((source) => ({
      source,
      destination: freelancing,
      permanent: true,
    }));
    return [...aliasRedirects, ...heldRedirects];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
          {
            key: "Content-Security-Policy-Report-Only",
            value: cspReportOnly,
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), display-capture=()",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
        ],
      },
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cross-Origin-Resource-Policy",
            value: "same-site",
          },
        ],
      },
    ];
  },
};

export default withPayload(withBundleAnalyzer(nextConfig), {
  devBundleServerPackages: false,
});
