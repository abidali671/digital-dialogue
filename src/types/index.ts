import type { SerializedEditorState } from "@payloadcms/richtext-lexical/lexical";

/** Rich text as stored by Payload's Lexical editor. */
export type RichTextDocument = SerializedEditorState;

export interface ICategoryData {
  id: number;
  label: string;
  slug: string;
  description?: string | null;
  updatedAt: string;
}

export type ImageSizeName = "thumbnail" | "card" | "hero";

export interface IImageSize {
  url: string;
  width: number;
  height: number;
}

export interface IImage {
  /** Absolute (bucket) URL, or a site path like /api/media/file/x.webp. */
  url: string;
  alt: string;
  width: number;
  height: number;
  sizes: Partial<Record<ImageSizeName, IImageSize>>;
}

export interface IKeywordTag {
  label: string;
  slug: string;
}

export interface IFaq {
  question: string;
  answer: string;
}

export interface IPostData {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  /** Only loaded for the article page. Listings leave it out. */
  content?: RichTextDocument;
  coverImage: IImage;
  category: ICategoryData;
  tags?: string | null;
  keywords?: string | null;
  publishDate?: string | null;
  faqs?: IFaq[];
  createdAt: string;
  updatedAt: string;
}
