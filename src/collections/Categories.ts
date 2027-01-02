import type { CollectionConfig } from "payload";
import { revalidateAfterChange, revalidateAfterDelete } from "@/lib/cms/revalidate";

export const Categories: CollectionConfig = {
  slug: "categories",
  admin: {
    useAsTitle: "label",
    defaultColumns: ["label", "slug", "updatedAt"],
  },
  access: {
    read: () => true,
  },
  hooks: {
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  fields: [
    { name: "label", type: "text", required: true },
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      index: true,
      admin: { description: "Used in /blogs/<slug>. Changing it breaks existing links." },
    },
    { name: "description", type: "textarea" },
    {
      name: "contentfulId",
      type: "text",
      index: true,
      admin: { readOnly: true, position: "sidebar", description: "Set by the Contentful migration." },
    },
  ],
};
