import type { CollectionConfig } from "payload";
import { revalidateAfterChange, revalidateAfterDelete } from "@/lib/cms/revalidate";

/** One file is stored per image. The site resizes it on request with next/image. */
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
  },
};
