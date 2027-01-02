import type { CollectionConfig } from "payload";
import { revalidateAfterChange, revalidateAfterDelete } from "@/lib/cms/revalidate";

export const Posts: CollectionConfig = {
  slug: "posts",
  admin: {
    useAsTitle: "title",
    defaultColumns: ["title", "category", "_status", "updatedAt"],
  },
  access: {
    // Visitors only ever see published posts; signed-in editors see drafts too.
    read: ({ req }) => (req.user ? true : { _status: { equals: "published" } }),
  },
  versions: {
    drafts: true,
    maxPerDoc: 50,
  },
  hooks: {
    afterChange: [revalidateAfterChange],
    afterDelete: [revalidateAfterDelete],
  },
  fields: [
    { name: "title", type: "text", required: true },
    {
      name: "slug",
      type: "text",
      required: true,
      unique: true,
      index: true,
      admin: {
        position: "sidebar",
        description: "Used in /blogs/<category>/<slug>. Changing it breaks existing links.",
      },
    },
    {
      name: "category",
      type: "relationship",
      relationTo: "categories",
      required: true,
      index: true,
      admin: { position: "sidebar" },
    },
    {
      name: "publishDate",
      type: "date",
      admin: {
        position: "sidebar",
        date: { pickerAppearance: "dayOnly" },
        description: "Shown as the published date. Leave empty to use the creation date.",
      },
    },
    { name: "coverImage", type: "upload", relationTo: "media", required: true },
    { name: "excerpt", type: "textarea", required: true },
    { name: "content", type: "richText", required: true },
    {
      name: "tags",
      type: "text",
      admin: { description: "Comma separated. Each tag gets a /tags/<slug> page." },
    },
    {
      name: "keywords",
      type: "text",
      maxLength: 256,
      admin: { description: "Comma separated search phrases for the meta keywords tag." },
    },
    {
      name: "faqs",
      type: "array",
      labels: { singular: "FAQ", plural: "FAQs" },
      fields: [
        { name: "question", type: "text", required: true },
        { name: "answer", type: "textarea", required: true },
      ],
    },
    {
      name: "contentfulId",
      type: "text",
      index: true,
      admin: { readOnly: true, position: "sidebar", description: "Set by the Contentful migration." },
    },
  ],
};
