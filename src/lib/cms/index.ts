/**
 * Site data access. Every read goes through Payload's Local API (no HTTP) and
 * is cached for an hour under CMS_CACHE_TAG. Publishing in the admin clears
 * that tag (see ./revalidate.ts), so changes show up straight away.
 */
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getPayload, type Where } from "payload";
import config from "@payload-config";
import type { Category, Media, Post } from "@/payload-types";
import type { ICategoryData, IImage, IPostData, ImageSizeName } from "@/types";
import { CMS_CACHE_TAG } from "./revalidate";

const REVALIDATE_SECONDS = 3600;

const getClient = () => getPayload({ config });

/** Dedupe within a request (React cache) and across requests (Next data cache). */
function cached<A extends (string | number | boolean | null | undefined | readonly string[])[], R>(
  name: string,
  fn: (...args: A) => Promise<R>,
) {
  return cache((...args: A) =>
    unstable_cache(() => fn(...args), ["cms", name, JSON.stringify(args)], {
      tags: [CMS_CACHE_TAG],
      revalidate: REVALIDATE_SECONDS,
    })(),
  );
}

const PUBLISHED: Where = { _status: { equals: "published" } };

function toCategory(doc: Category): ICategoryData {
  return {
    id: doc.id,
    label: doc.label,
    slug: doc.slug,
    description: doc.description ?? null,
    updatedAt: doc.updatedAt,
  };
}

function toImage(doc: Media): IImage | null {
  if (!doc.url) return null;
  const sizes: IImage["sizes"] = {};
  for (const name of ["thumbnail", "card", "hero"] as ImageSizeName[]) {
    const size = doc.sizes?.[name];
    if (size?.url && size.width && size.height) {
      sizes[name] = { url: size.url, width: size.width, height: size.height };
    }
  }
  return {
    url: doc.url,
    alt: doc.alt,
    width: doc.width ?? 1200,
    height: doc.height ?? 630,
    sizes,
  };
}

/** Posts whose category or cover image is missing are left out, as Contentful did with unresolved links. */
function toPost(doc: Post): IPostData | null {
  if (typeof doc.category !== "object" || !doc.category) return null;
  if (typeof doc.coverImage !== "object" || !doc.coverImage) return null;
  const coverImage = toImage(doc.coverImage);
  if (!coverImage) return null;

  return {
    id: doc.id,
    title: doc.title,
    slug: doc.slug,
    excerpt: doc.excerpt,
    ...(doc.content ? { content: doc.content as IPostData["content"] } : {}),
    coverImage,
    category: toCategory(doc.category),
    tags: doc.tags ?? null,
    keywords: doc.keywords ?? null,
    publishDate: doc.publishDate ?? null,
    faqs: (doc.faqs ?? []).map(({ question, answer }) => ({ question, answer })),
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function toPosts(docs: Post[]) {
  return docs.map(toPost).filter((post): post is IPostData => post !== null);
}

export const getCategoryBySlug = cached(
  "categoryBySlug",
  async (slug: string): Promise<ICategoryData | null> => {
    const payload = await getClient();
    const { docs } = await payload.find({
      collection: "categories",
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
    });
    return docs[0] ? toCategory(docs[0]) : null;
  },
);

export const getAllCategories = cached(
  "allCategories",
  async (): Promise<ICategoryData[]> => {
    const payload = await getClient();
    const { docs } = await payload.find({
      collection: "categories",
      pagination: false,
      depth: 0,
      sort: "label",
    });
    return docs.map(toCategory);
  },
);

/** A published post with its article body, only when it belongs to that category. */
export const getPost = cached(
  "post",
  async (categorySlug: string, slug: string): Promise<IPostData | null> => {
    const payload = await getClient();
    const { docs } = await payload.find({
      collection: "posts",
      where: {
        and: [
          PUBLISHED,
          { slug: { equals: slug } },
          { "category.slug": { equals: categorySlug } },
        ],
      },
      limit: 1,
      depth: 1,
      draft: false,
    });
    return docs[0] ? toPost(docs[0]) : null;
  },
);

export type ListPostsOptions = {
  categoryId?: number;
  excludeId?: number;
  /** Case-insensitive; every word must appear in the tags field. */
  tagsLike?: string;
  /** Case-insensitive; every word must appear in the keywords field. */
  keywordsLike?: string;
  slugs?: readonly string[];
  /** Posts per page, or "all" for every published post. */
  limit: number | "all";
  page?: number;
};

/** Published posts, newest update first, without article bodies. */
export const listPosts = cache(
  (options: ListPostsOptions): Promise<{ posts: IPostData[]; total: number }> =>
    listPostsCached(
      options.categoryId ?? null,
      options.excludeId ?? null,
      options.tagsLike ?? null,
      options.keywordsLike ?? null,
      options.slugs ?? null,
      options.limit,
      options.page ?? 1,
    ),
);

const listPostsCached = cached(
  "listPosts",
  async (
    categoryId: number | null,
    excludeId: number | null,
    tagsLike: string | null,
    keywordsLike: string | null,
    slugs: readonly string[] | null,
    limit: number | "all",
    page: number,
  ) => {
    const conditions: Where[] = [PUBLISHED];
    if (categoryId !== null) conditions.push({ category: { equals: categoryId } });
    if (excludeId !== null) conditions.push({ id: { not_equals: excludeId } });
    if (tagsLike) conditions.push({ tags: { like: tagsLike } });
    if (keywordsLike) conditions.push({ keywords: { like: keywordsLike } });
    if (slugs) conditions.push({ slug: { in: [...slugs] } });

    const payload = await getClient();
    const result = await payload.find({
      collection: "posts",
      where: { and: conditions },
      sort: "-updatedAt",
      depth: 1,
      draft: false,
      select: { content: false },
      ...(limit === "all" ? { pagination: false } : { limit, page }),
    });
    return { posts: toPosts(result.docs as Post[]), total: result.totalDocs };
  },
);

/** Posts by slug, in the order given. */
export async function getPostsBySlugs(slugs: readonly string[]) {
  if (!slugs.length) return [];
  const { posts } = await listPosts({ slugs, limit: slugs.length });
  const bySlug = new Map(posts.map((post) => [post.slug, post]));
  return slugs
    .map((slug) => bySlug.get(slug))
    .filter((post): post is IPostData => Boolean(post));
}
