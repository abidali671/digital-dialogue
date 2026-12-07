import config from "@/lib/config";

/** Media URLs can be site-relative (/api/media/file/...); feeds and meta tags need absolute ones. */
export function absoluteUrl(url: string) {
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("//")) return `https:${url}`;
  return `${config.BASE_URL}${url.startsWith("/") ? url : `/${url}`}`;
}
