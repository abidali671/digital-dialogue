import type { CollectionConfig } from "payload";
import { revalidateAfterChange, revalidateAfterDelete } from "@/lib/cms/revalidate";

/**
 * Sizes match the widths the site requests:
 * 160 (top picks), 800 (post cards), 1200 (hero and article cover).
 */
export const IMAGE_SIZES = {
  thumbnail: 160,
  card: 800,
  hero: 1200,
} as const;

export type ImageSizeName = keyof typeof IMAGE_SIZES;

const webp = { format: "webp" as const, options: { quality: 75 } };

export const Media: CollectionConfig = {
  slug: "media",
  access: {
    read: () => true,
  },
  hooks: {
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  fields: [
    {
      name: "alt",
      type: "text",
      required: true,
    },
    {
      name: "contentfulId",
      type: "text",
      index: true,
      admin: { readOnly: true, position: "sidebar", description: "Set by the Contentful migration." },
    },
  ],
  upload: {
    mimeTypes: ["image/*"],
    imageSizes: (Object.keys(IMAGE_SIZES) as ImageSizeName[]).map((name) => ({
      name,
      width: IMAGE_SIZES[name],
      withoutEnlargement: true,
      formatOptions: webp,
    })),
    adminThumbnail: "thumbnail",
  },
};
