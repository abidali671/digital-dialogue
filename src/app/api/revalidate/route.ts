import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { CONTENTFUL_CACHE_TAG } from "@/lib/contentful/client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const STATIC_PATHS = [
  "/",
  "/blogs",
  "/about",
  "/contact-us",
  "/privacy-policy",
  "/terms-of-service",
  "/affiliate-disclosure",
  "/disclaimer",
  "/tools",
  "/tools/upwork-fee-calculator",
  "/tools/fiverr-fee-calculator",
  "/tools/upwork-connects-calculator",
  "/tools/freelance-rate-calculator",
  "/tools/freelance-invoice-generator",
  "/feed.xml",
] as const;

type ContentfulListItem = {
  fields?: {
    slug?: string;
    category?: { fields?: { slug?: string } };
  };
};

function getSecret(request: NextRequest) {
  const header = request.headers.get("authorization");
  return header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

function isAuthorized(request: NextRequest) {
  const expected = process.env.REVALIDATE_SECRET;
  const given = getSecret(request);
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Normalize a site-relative path like `/blogs/seo/my-post`. Returns null if invalid. */
function normalizePath(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let pathname: string;
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      pathname = new URL(trimmed).pathname;
    } else {
      pathname = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    }
  } catch {
    return null;
  }

  if (
    pathname.includes("?") ||
    pathname.includes("#") ||
    pathname.includes("..") ||
    pathname.includes("//")
  ) {
    return null;
  }

  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }

  return pathname;
}

async function getRawPath(request: NextRequest): Promise<string | null> {
  try {
    const body = await request.json();
    if (body && typeof body.path === "string") return body.path;
  } catch {
    // no / invalid JSON — full revalidate
  }

  return null;
}

function contentfulRetryDelay(res: Response) {
  const resetSeconds = Number(res.headers.get("X-Contentful-RateLimit-Reset"));
  if (!Number.isFinite(resetSeconds) || resetSeconds < 0) return 250;
  return Math.min(resetSeconds * 1000, 2000);
}

async function fetchContentful(url: string, accessToken: string) {
  const init = {
    cache: "no-store" as const,
    headers: { Authorization: `Bearer ${accessToken}` },
  };

  let res = await fetch(url, init);
  if (res.status === 429 || res.status >= 500) {
    await res.arrayBuffer().catch(() => undefined);
    await new Promise((resolve) =>
      setTimeout(resolve, contentfulRetryDelay(res))
    );
    res = await fetch(url, init);
  }
  return res;
}

/** Fresh Contentful list (bypass Next data cache) so we can purge every post path. */
async function fetchAllBlogPaths(): Promise<string[]> {
  const space = process.env.CONTENTFUL_SPACE_ID;
  const environment = process.env.CONTENTFUL_ENVIRONMENT || "master";
  const accessToken = process.env.CONTENTFUL_DELIVERY_ACCESS_TOKEN;
  if (!space || !accessToken) return [];

  const paths: string[] = [];
  const limit = 100;
  let skip = 0;
  let total = Infinity;

  while (skip < total) {
    const params = new URLSearchParams({
      content_type: "post",
      include: "1",
      limit: String(limit),
      skip: String(skip),
    });

    const url = `https://cdn.contentful.com/spaces/${space}/environments/${environment}/entries?${params}`;
    const res = await fetchContentful(url, accessToken);
    if (!res.ok) break;

    const data = (await res.json()) as {
      items?: ContentfulListItem[];
      total?: number;
      includes?: {
        Entry?: Array<{
          sys?: { id?: string; contentType?: { sys?: { id?: string } } };
          fields?: { slug?: string };
        }>;
      };
    };

    total = data.total ?? 0;
    const categoryById = new Map<string, string>();
    for (const entry of data.includes?.Entry ?? []) {
      if (
        entry.sys?.contentType?.sys?.id === "category" &&
        entry.sys?.id &&
        entry.fields?.slug
      ) {
        categoryById.set(entry.sys.id, entry.fields.slug);
      }
    }

    for (const item of data.items ?? []) {
      const postSlug = item.fields?.slug;
      if (!postSlug) continue;

      const categoryField = item.fields?.category as
        | { fields?: { slug?: string }; sys?: { id?: string } }
        | undefined;
      const categorySlug =
        categoryField?.fields?.slug ||
        (categoryField?.sys?.id
          ? categoryById.get(categoryField.sys.id)
          : undefined);
      if (!categorySlug) continue;

      paths.push(`/blogs/${categorySlug}/${postSlug}`);
    }

    skip += limit;
  }

  // Also purge category listing pages
  const categoryParams = new URLSearchParams({
    content_type: "category",
    limit: "100",
  });
  const categoryRes = await fetchContentful(
    `https://cdn.contentful.com/spaces/${space}/environments/${environment}/entries?${categoryParams}`,
    accessToken
  );
  if (categoryRes.ok) {
    const categoryData = (await categoryRes.json()) as {
      items?: Array<{ fields?: { slug?: string } }>;
    };
    for (const item of categoryData.items ?? []) {
      if (item.fields?.slug) paths.push(`/blogs/${item.fields.slug}`);
    }
  }

  return paths;
}

async function revalidateAll() {
  revalidateTag(CONTENTFUL_CACHE_TAG, { expire: 0 });

  const blogPaths = await fetchAllBlogPaths();
  const paths = [...STATIC_PATHS, ...blogPaths];

  for (const path of paths) {
    revalidatePath(path);
  }

  return NextResponse.json({
    revalidated: true,
    now: Date.now(),
    scope: "all",
    tag: CONTENTFUL_CACHE_TAG,
    pathCount: paths.length,
    paths: STATIC_PATHS,
    blogPathCount: blogPaths.length,
  });
}

function revalidateOne(path: string) {
  // Must clear the Contentful fetch tag too — path-only purge used to rebuild
  // the page from a still-cached Delivery response (up to REVALIDATE_DETAIL).
  revalidateTag(CONTENTFUL_CACHE_TAG, { expire: 0 });
  revalidatePath(path);
  return NextResponse.json({
    revalidated: true,
    now: Date.now(),
    scope: "path",
    path,
    tag: CONTENTFUL_CACHE_TAG,
  });
}

/**
 * Clear cache on demand. POST only.
 * Authorization: Bearer <REVALIDATE_SECRET>
 *
 * Full site: POST /api/revalidate
 * Single page: POST /api/revalidate
 *   { "path": "/blogs/category/slug" }
 *   (also clears the Contentful data tag so the page does not rebuild from a stale fetch)
 */
async function handleRevalidate(request: NextRequest) {
  if (!process.env.REVALIDATE_SECRET || !isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawPath = await getRawPath(request);
  if (rawPath !== null) {
    const path = normalizePath(rawPath);
    if (!path) {
      return NextResponse.json(
        {
          error:
            "Invalid path. Use a site-relative path like /blogs/category/slug",
        },
        { status: 400 }
      );
    }
    return revalidateOne(path);
  }

  return revalidateAll();
}

export async function GET() {
  return NextResponse.json(
    { error: "Method Not Allowed" },
    { status: 405, headers: { Allow: "POST" } }
  );
}

export async function POST(request: NextRequest) {
  return handleRevalidate(request);
}
