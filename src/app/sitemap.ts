import type { MetadataRoute } from "next";
import { getAllCategories, listPosts } from "@/lib/cms";
import config from "@/lib/config";
import { getPostTags } from "@/lib/keywords";
import { MIN_POSTS_FOR_INDEXABLE_TAG, tagPostStats } from "@/lib/tags";
import { AUTHORS } from "@/constants/authors";

export const revalidate = 3600;

function entry(
  path: string,
  options: {
    lastModified?: string | Date;
    changeFrequency?: NonNullable<
      MetadataRoute.Sitemap[number]["changeFrequency"]
    >;
    priority?: number;
  } = {},
) {
  return {
    url: path === "/" ? config.BASE_URL : `${config.BASE_URL}${path}`,
    ...(options.lastModified
      ? { lastModified: new Date(options.lastModified) }
      : {}),
    changeFrequency: options.changeFrequency ?? "weekly",
    priority: options.priority ?? 0.5,
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    entry("/", { changeFrequency: "daily", priority: 1 }),
    entry("/blogs", { changeFrequency: "daily", priority: 0.9 }),
    entry("/about", { changeFrequency: "yearly", priority: 0.4 }),
    entry("/contact-us", { changeFrequency: "yearly", priority: 0.3 }),
    entry("/privacy-policy", { changeFrequency: "yearly", priority: 0.3 }),
    entry("/terms-of-service", { changeFrequency: "yearly", priority: 0.3 }),
    entry("/affiliate-disclosure", { changeFrequency: "yearly", priority: 0.3 }),
    entry("/disclaimer", { changeFrequency: "yearly", priority: 0.3 }),
    entry("/tools", { changeFrequency: "monthly", priority: 0.6 }),
    entry("/tools/upwork-fee-calculator", {
      changeFrequency: "monthly",
      priority: 0.8,
    }),
    entry("/tools/fiverr-fee-calculator", {
      changeFrequency: "monthly",
      priority: 0.8,
    }),
    entry("/tools/upwork-connects-calculator", {
      changeFrequency: "monthly",
      priority: 0.8,
    }),
    entry("/tools/freelance-rate-calculator", {
      changeFrequency: "monthly",
      priority: 0.8,
    }),
    entry("/tools/freelance-invoice-generator", {
      changeFrequency: "monthly",
      priority: 0.8,
    }),
  ];

  try {
    const [{ posts }, categories] = await Promise.all([
      listPosts({ limit: "all" }),
      getAllCategories(),
    ]);

    const categoryRoutes = categories.map(
      (category) =>
        entry(`/blogs/${category.slug}`, {
          lastModified: category.updatedAt,
          changeFrequency: "weekly",
          priority: 0.7,
        }),
    );

    const postRoutes = posts
      .filter((post) => post.slug && post.category?.slug)
      .map((post) =>
        entry(
          `/blogs/${post.category.slug}/${post.slug}`,
          {
            lastModified: post.updatedAt,
            changeFrequency: "weekly",
            priority: 0.8,
          },
        ),
      );

    const authorRoutes = AUTHORS.map((author) =>
      entry(`/authors/${author.slug}`, {
        changeFrequency: "monthly",
        priority: 0.5,
      }),
    );

    const tagRoutes = tagPostStats(
      posts.map((post) => ({
        updatedAt: post.updatedAt,
        tags: getPostTags(post),
      })),
    )
      .filter((tag) => tag.count >= MIN_POSTS_FOR_INDEXABLE_TAG)
      .map((tag) =>
        entry(`/tags/${tag.slug}`, {
          lastModified: tag.lastModified,
          changeFrequency: "weekly",
          priority: 0.6,
        }),
      );

    return [
      ...staticRoutes,
      ...categoryRoutes,
      ...postRoutes,
      ...authorRoutes,
      ...tagRoutes,
    ];
  } catch (error) {
    console.error("Sitemap: failed to load CMS entries", error);
    return staticRoutes;
  }
}
