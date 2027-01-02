import type { Metadata } from "next";
import { cache } from "react";
import { listPosts } from "@/lib/cms";
import config from "@/lib/config";
import constants from "@/constants";
import BlogsListing from "@/components/blogs/BlogsListing";
import { paginateMatchedPosts, parseSearchQuery } from "@/lib/listing";
import {
  assertPageInRange,
  pageCount,
  parsePageQuery,
} from "@/lib/pagination";
import {
  DEFAULT_OG_IMAGE,
  pageTitle,
  resolvePageTitle,
  withPageMetaDescription,
} from "@/lib/metadata";

// No loading.tsx on this segment. It would also wrap nested category
// and article routes and force their not-found responses to stay HTTP 200.
export const revalidate = 3600;

type PageProps = {
  searchParams: Promise<{ page?: string; q?: string }>;
};

const loadBlogPage = cache(async (page: number, searchQuery: string) => {
  if (searchQuery) {
    const { posts } = await listPosts({ limit: 1000 });
    return paginateMatchedPosts(posts, searchQuery, page);
  }

  const { posts, total } = await listPosts({
    limit: config.BLOGS_PER_PAGE,
    page,
  });
  return {
    posts,
    total,
    totalPages: pageCount(total, config.BLOGS_PER_PAGE),
  };
});

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const currentPage = parsePageQuery(searchParams.page);
  const { totalPages } = await loadBlogPage(
    currentPage,
    parseSearchQuery(searchParams.q),
  );
  assertPageInRange(currentPage, totalPages);
  const pageSuffix = currentPage > 1 ? `, Page ${currentPage}` : "";
  const title = `Freelancing Articles and Upwork Guides${pageSuffix}`;
  const resolvedTitle = resolvePageTitle(title);
  const description = withPageMetaDescription(
    constants.descriptions.BLOGS,
    currentPage,
  );
  const canonical = currentPage > 1 ? `/blogs?page=${currentPage}` : "/blogs";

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
}

export default async function BlogsPage(props: PageProps) {
  const searchParams = await props.searchParams;
  const currentPage = parsePageQuery(searchParams.page);
  const searchQuery = parseSearchQuery(searchParams.q);

  const { posts, total, totalPages } = await loadBlogPage(
    currentPage,
    searchQuery,
  );
  assertPageInRange(currentPage, totalPages);

  return (
    <BlogsListing
      posts={posts}
      currentPage={currentPage}
      totalPages={totalPages}
      total={total}
      searchQuery={searchQuery}
    />
  );
}
