import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { CMS_CACHE_TAG, purgeSiteCache } from "@/lib/cms/revalidate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

/** Clears all CMS data and every rendered page. Publishing in /admin does this too. */
function revalidateAll() {
  purgeSiteCache();
  return NextResponse.json({
    revalidated: true,
    now: Date.now(),
    scope: "all",
    tag: CMS_CACHE_TAG,
  });
}

function revalidateOne(path: string) {
  // Clear the CMS data tag too, or the page would rebuild from cached data.
  revalidateTag(CMS_CACHE_TAG, { expire: 0 });
  revalidatePath(path);
  return NextResponse.json({
    revalidated: true,
    now: Date.now(),
    scope: "path",
    path,
    tag: CMS_CACHE_TAG,
  });
}

/**
 * Clear cache on demand. POST only.
 * Authorization: Bearer <REVALIDATE_SECRET>
 *
 * Full site: POST /api/revalidate
 * Single page: POST /api/revalidate
 *   { "path": "/blogs/category/slug" }
 *   (also clears the CMS data tag so the page does not rebuild from stale data)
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
