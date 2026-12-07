import Link from "next/link";
import CoverImage from "@/components/CoverImage";
import { IPostData } from "@/types";
import { formatLongDate, getPublishedDate } from "@/helper";

function postHref(post: IPostData) {
  return `/blogs/${post.category.slug}/${post.slug}`;
}

export function HomePostCard({
  post,
  priority = false,
}: {
  post: IPostData;
  priority?: boolean;
}) {
  return (
    <Link href={postHref(post)} className="home-pc group">
      <div className="relative aspect-video w-full overflow-hidden bg-mist-soft">
        <CoverImage
          src={post.coverImage.url}
          alt={post.title}
          width={800}
          height={450}
          sizes="(min-width: 1024px) 384px, (min-width: 640px) 50vw, 100vw"
          loading={priority ? "eager" : "lazy"}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="home-eyebrow flex items-center gap-2">
          <span aria-hidden="true" className="h-px w-6 bg-[#0f766e]" />
          {post.category.label}
        </p>
        <h3 className="home-pc-t mt-3 font-display text-[18px] font-semibold leading-snug text-ink md:text-[20px]">
          {post.title}
        </h3>
        <p className="home-body mt-2 text-[16px] leading-relaxed">
          {post.excerpt}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <p className="home-mute text-[14px] tabular-nums">
            {formatLongDate(getPublishedDate(post))}
          </p>
          <span className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-[#0f766e] group-hover:text-[#115e59]">
            Read Article
          </span>
        </div>
      </div>
    </Link>
  );
}

export function BlogsFeaturedCard({ post }: { post: IPostData }) {
  return (
    <section aria-label="Featured guide" className="mt-8">
      <Link
        href={postHref(post)}
        className="home-pc group grid overflow-hidden rounded-2xl lg:grid-cols-[1.15fr_1fr]"
      >
        <div className="relative aspect-video w-full overflow-hidden bg-mist-soft">
          <CoverImage
            src={post.coverImage.url}
            alt={post.title}
            width={1200}
            height={675}
            sizes="(min-width: 1024px) 640px, 100vw"
            fetchPriority="high"
            className="h-full w-full object-cover"
          />
        </div>
        <div className="flex flex-col justify-center p-5 sm:p-8 lg:p-10">
          <p className="home-eyebrow">
            Featured · {post.category.label}
          </p>
          <h2 className="home-pc-t mt-3 font-display text-[24px] font-bold leading-snug text-ink md:text-[30px]">
            {post.title}
          </h2>
          <p className="home-body mt-3 text-[16px] leading-relaxed md:text-[18px]">
            {post.excerpt}
          </p>
          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="home-mute text-[14px] tabular-nums">
              {formatLongDate(getPublishedDate(post))}
            </p>
            <span className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-[#0f766e] group-hover:text-[#115e59]">
              Read Article
            </span>
          </div>
        </div>
      </Link>
    </section>
  );
}
