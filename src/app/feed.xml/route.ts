import { listPosts } from "@/lib/cms";
import config from "@/lib/config";
import { getPublishedDate } from "@/helper";
import { absoluteUrl as absoluteMediaUrl } from "@/lib/media";

const REVALIDATE_SECONDS = 3600;

export const revalidate = 3600;
export const dynamic = "force-static";

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRfc822(iso: string) {
  return new Date(iso).toUTCString();
}

function absoluteUrl(path: string) {
  if (path.startsWith("http")) return path;
  if (path.startsWith("//")) return `https:${path}`;
  return `${config.BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

const mediaUrlFor = absoluteMediaUrl;

function imageType(url: string) {
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase();
  if (ext === "webp") return "image/webp";
  if (ext === "png") return "image/png";
  return "image/jpeg";
}

export async function GET() {
  const { posts } = await listPosts({ limit: 50 });
  const buildDate = toRfc822(new Date().toISOString());

  const items = posts
    .filter(
      (post) =>
        post.slug &&
        post.category?.slug &&
        post.title
    )
    .map((post) => {
      const path = `/blogs/${post.category.slug}/${post.slug}`;
      const link = absoluteUrl(path);
      const pubDate = toRfc822(getPublishedDate(post));
      const cover = post.coverImage ? mediaUrlFor(post.coverImage.url) : "";
      const enclosure = cover
        ? `\n      <enclosure url="${escapeXml(cover)}" type="${imageType(cover)}" />`
        : "";

      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(post.excerpt || "")}</description>
      <category>${escapeXml(post.category.label)}</category>${enclosure}
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(config.SITE_NAME)}</title>
    <link>${escapeXml(config.BASE_URL)}</link>
    <description>${escapeXml(config.DEFAULT_DESCRIPTION)}</description>
    <language>en-US</language>
    <lastBuildDate>${buildDate}</lastBuildDate>
    <atom:link href="${escapeXml(`${config.BASE_URL}/feed.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": `public, s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate`,
    },
  });
}
