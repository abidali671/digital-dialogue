import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getCategoryBySlug, listPosts } from "@/lib/cms";
import config from "@/lib/config";
import BlogsListing from "@/components/blogs/BlogsListing";
import { paginateMatchedPosts, parseSearchQuery } from "@/lib/listing";
import { isNextNotFound } from "@/lib/next-errors";
import {
  assertPageInRange,
  pageCount,
  parsePageQuery,
} from "@/lib/pagination";
import { DEFAULT_OG_IMAGE, pageTitle, resolvePageTitle, withPageMetaDescription } from "@/lib/metadata";

// No loading.tsx on this segment or its parents. A loading boundary
// flushes HTTP 200 before notFound() can set the status.
export const revalidate = 3600;

type PageProps = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
};

const loadCategoryPage = cache(
  async (categorySlug: string, page: number, searchQuery: string) => {
    const category = await getCategoryBySlug(categorySlug);
    if (!category) return { category: null, posts: [], total: 0, totalPages: 1 };

    if (searchQuery) {
      const { posts } = await listPosts({ categoryId: category.id, limit: 1000 });
      const matched = paginateMatchedPosts(posts, searchQuery, page);
      return {
        category,
        posts: matched.posts,
        total: matched.total,
        totalPages: matched.totalPages,
      };
    }

    const { posts, total } = await listPosts({
      categoryId: category.id,
      limit: config.BLOGS_PER_PAGE,
      page,
    });

    return {
      category,
      posts,
      total,
      totalPages: pageCount(total, config.BLOGS_PER_PAGE),
    };
  }
);

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const params = await props.params;
  try {
    const currentPage = parsePageQuery(searchParams.page);
    const searchQuery = parseSearchQuery(searchParams.q);
    const { category, totalPages } = await loadCategoryPage(
      params.category,
      currentPage,
      searchQuery
    );
    if (!category) notFound();
    assertPageInRange(currentPage, totalPages);

    const pageSuffix = currentPage > 1 ? `, Page ${currentPage}` : "";
    const label = String(category.label);
    const title = `${label} Articles${pageSuffix}`;
    const resolvedTitle = resolvePageTitle(title);
    const fallback = `Browse practical ${label.toLowerCase()} articles, guides, and tips from Digital Dialogue.`;
    const rawDescription = (category.description || fallback)
      .replace(/\s+/g, " ")
      .trim();
    const description = withPageMetaDescription(
      rawDescription.length > 160
        ? `${rawDescription.slice(0, 157).trimEnd()}...`
        : rawDescription,
      currentPage
    );
    const canonical =
      currentPage > 1
        ? `/blogs/${params.category}?page=${currentPage}`
        : `/blogs/${params.category}`;

    return {
      title: pageTitle(title),
      description,
      alternates: { canonical },
      openGraph: {
        title: resolvedTitle,
        description,
        url: canonical,
        images: [DEFAULT_OG_IMAGE],
      },
    };
  } catch (error) {
    if (isNextNotFound(error)) throw error;
    return {
      title: pageTitle("Blog Category"),
      description: "Browse practical articles by topic on Digital Dialogue.",
    };
  }
}

export default async function CategoryPage(props: PageProps) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  try {
    const searchQuery = parseSearchQuery(searchParams.q);
    const currentPage = parsePageQuery(searchParams.page);
    const { category, posts, total, totalPages } = await loadCategoryPage(
      params.category,
      currentPage,
      searchQuery
    );
    if (!category) notFound();
    assertPageInRange(currentPage, totalPages);

    const label = String(category.label);
    const description =
      category.description?.replace(/\s+/g, " ").trim() ||
      `Browse practical ${label.toLowerCase()} articles, guides, and tips from Digital Dialogue.`;

    return (
      <BlogsListing
        posts={posts}
        title={label}
        description={description}
        basePath={`/blogs/${params.category}`}
        searchQuery={searchQuery}
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
      />
    );
  } catch (error) {
    if (isNextNotFound(error)) throw error;
    redirect("/");
  }
}
