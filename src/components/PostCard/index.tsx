import React from "react";
import Image from "next/image";
import Link from "next/link";
import { IPostData } from "@/types";
import { formatLongDate, getPublishedDate } from "@/helper";

interface CardPropsT {
  data: IPostData;
  priority?: boolean;
}

const PostCard = ({ data, priority = false }: CardPropsT) => {
  const { category, coverImage, title, excerpt, slug } = data;
  const publishedAt = getPublishedDate(data);

  return (
    <Link
      href={`/blogs/${category.slug}/${slug}`}
      className="post-card-root"
    >
      <div className="post-card-cover-wrapper">
        <Image
          src={coverImage.url}
          alt={title}
          width={800}
          height={450}
          sizes="(min-width: 1024px) 384px, (min-width: 640px) 50vw, 100vw"
          loading={priority ? "eager" : "lazy"}
        />
      </div>
      <div className="post-card-content-wrapper">
        <div className="post-card-label-wrapper">
          <hr className="post-card-label-line" />
          <p>{category.label}</p>
        </div>
        <h3 className="post-card-title">{title}</h3>
        <p className="post-card-excerpt">{excerpt}</p>
        <p className="post-card-created-date">
          {formatLongDate(publishedAt)}
        </p>

        <p className="post-card-read-text">Read Article</p>
      </div>
    </Link>
  );
};

export default PostCard;
