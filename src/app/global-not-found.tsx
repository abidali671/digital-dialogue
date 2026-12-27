import type { Metadata } from "next";
import Layout from "@/components/layout";
import FontPreloads from "@/components/FontPreloads";
import NotFoundContent from "@/components/NotFoundContent";
import config from "@/lib/config";
// Same order as src/app/(frontend)/layout.tsx: page and component CSS, then Tailwind, then base.css.
import "@/styles/components/container.css";
import "@/styles/components/post-card.css";
import "@/styles/pages/blog-detail.css";
import "@/styles/pages/fee-calculator.css";
import "@/styles/pages/home.css";
import "@/styles/global.css";
import "@/styles/base.css";

export const metadata: Metadata = {
  title: `Page Not Found | ${config.SITE_NAME}`,
  description: "The requested page does not exist or has moved.",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
};

/**
 * 404 for URLs that match no route. The site and the Payload admin each have
 * their own root layout, so there is no shared layout to render this inside.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <FontPreloads />
      </head>
      <body className="font-body" suppressHydrationWarning>
        <Layout>
          <NotFoundContent />
        </Layout>
      </body>
    </html>
  );
}
