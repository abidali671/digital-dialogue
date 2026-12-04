import type { Metadata } from "next";
import NotFoundContent from "@/components/NotFoundContent";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The requested page does not exist or has moved.",
  robots: { index: false, follow: false },
};

/** Used when a site page calls notFound(). */
export default function NotFound() {
  return <NotFoundContent />;
}
