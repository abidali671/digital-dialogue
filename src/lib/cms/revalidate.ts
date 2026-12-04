import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from "payload";
import { revalidatePath, revalidateTag } from "next/cache";

/** Every CMS query is cached under this tag (see src/lib/cms/index.ts). */
export const CMS_CACHE_TAG = "cms";

/** Clear cached CMS data and every rendered page. */
export function purgeSiteCache() {
  revalidateTag(CMS_CACHE_TAG, { expire: 0 });
  revalidatePath("/", "layout");
}

function purgeFromHook(context: Record<string, unknown>) {
  if (context.disableRevalidate) return;
  try {
    purgeSiteCache();
  } catch (error) {
    // Outside a Next.js request (for example a CLI script) there is no cache to clear.
    if (process.env.NODE_ENV !== "production") {
      console.warn("CMS revalidate skipped:", (error as Error).message);
    }
  }
}

export const revalidateAfterChange: CollectionAfterChangeHook = ({
  doc,
  previousDoc,
  req,
}) => {
  // A draft that was never published does not change the site.
  const isDraft = doc?._status === "draft";
  const wasPublished = previousDoc?._status === "published";
  if (isDraft && !wasPublished) return doc;
  purgeFromHook(req.context);
  return doc;
};

export const revalidateAfterDelete: CollectionAfterDeleteHook = ({ doc, req }) => {
  purgeFromHook(req.context);
  return doc;
};
