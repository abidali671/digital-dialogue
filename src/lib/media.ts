import config from "@/lib/config";
import type { IImage, ImageSizeName } from "@/types";

const SIZE_FOR_WIDTH: Record<160 | 800 | 1200, ImageSizeName> = {
  160: "thumbnail",
  800: "card",
  1200: "hero",
};

/** URL of the stored image size for this display width (generated on upload). */
export function mediaUrl(image: IImage, width: 160 | 800 | 1200) {
  return image.sizes[SIZE_FOR_WIDTH[width]]?.url || image.url;
}

/** Media URLs can be site-relative (/api/media/file/...); feeds and meta tags need absolute ones. */
export function absoluteUrl(url: string) {
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("//")) return `https:${url}`;
  return `${config.BASE_URL}${url.startsWith("/") ? url : `/${url}`}`;
}
