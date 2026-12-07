/**
 * Copy published Contentful content into Payload.
 *
 *   npm run migrate:contentful -- dry-run     convert and report, write nothing
 *   npm run migrate:contentful                copy everything
 *
 * Reads CONTENTFUL_SPACE_ID, CONTENTFUL_DELIVERY_ACCESS_TOKEN and
 * CONTENTFUL_ENVIRONMENT, plus the usual Payload env (DATABASE_URL, S3_*).
 *
 * Categories, media and posts are matched on their Contentful id, so a re-run adds
 * no duplicates. It does overwrite imported posts and categories with the Contentful
 * version, so do not re-run after editing them in Payload. Contentful is only read.
 */
import { getPayload, type Payload } from "payload";
import { sql } from "@payloadcms/db-postgres";
import config from "../src/payload.config";
import type { Post } from "../src/payload-types";

type CtfSys = {
  id: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  type: string;
  contentType?: { sys: { id: string } };
};
type CtfLink = { sys: { id: string; type: "Link"; linkType: string } };
type CtfEntry<F> = { sys: CtfSys; fields: F };
type CtfAsset = CtfEntry<{
  title?: string;
  description?: string;
  file?: { url: string; fileName: string; contentType: string; details?: { size?: number } };
}>;
type CtfCategory = CtfEntry<{ label: string; slug: string; description?: string }>;
type CtfPost = CtfEntry<{
  title: string;
  slug?: string;
  excerpt: string;
  content: CtfNode;
  coverImage: CtfLink;
  category: CtfLink;
  tags?: string;
  keywords?: string;
  publishDate?: string;
  faqs?: { question?: string; answer?: string }[];
}>;
type CtfNode = {
  nodeType: string;
  content?: CtfNode[];
  value?: string;
  marks?: { type: string }[];
  data?: { uri?: string; target?: CtfLink };
};

type LexNode = Record<string, unknown> & { type: string };

// `payload run` only passes positional arguments on to the script.
const DRY_RUN = process.argv.includes("dry-run") || process.env.DRY_RUN === "1";

/** Database errors carry the useful part (the constraint) in `cause`. */
function errorMessage(error: unknown): string {
  const err = error as Error & { cause?: unknown };
  const cause = err.cause as (Error & { detail?: string }) | undefined;
  const first = (err.message ?? String(error)).split(/\r?\n/)[0].slice(0, 160);
  return cause ? `${cause.message}${cause.detail ? ` (${cause.detail})` : ""}` : first;
}

const space = process.env.CONTENTFUL_SPACE_ID;
const token = process.env.CONTENTFUL_DELIVERY_ACCESS_TOKEN;
const environment = process.env.CONTENTFUL_ENVIRONMENT || "master";

const warnings: string[] = [];
const warn = (message: string) => {
  warnings.push(message);
  console.warn(`  ! ${message}`);
};

// ---------------------------------------------------------------------------
// Contentful Delivery API

async function cda<T>(path: string): Promise<T> {
  const url = `https://cdn.contentful.com/spaces/${space}/environments/${environment}${path}`;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 429 || res.status >= 500) {
      const reset = Number(res.headers.get("X-Contentful-RateLimit-Reset")) || 1;
      await new Promise((resolve) => setTimeout(resolve, Math.min(reset, 5) * 1000));
      continue;
    }
    if (!res.ok) {
      throw new Error(`Contentful ${res.status} for ${path}: ${(await res.text()).slice(0, 200)}`);
    }
    return (await res.json()) as T;
  }
  throw new Error(`Contentful kept rate limiting ${path}`);
}

async function fetchAll<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  const limit = 100;
  for (let skip = 0; ; skip += limit) {
    const sep = path.includes("?") ? "&" : "?";
    const page = await cda<{ items: T[]; total: number }>(
      `${path}${sep}limit=${limit}&skip=${skip}`,
    );
    items.push(...page.items);
    if (skip + limit >= page.total) return items;
  }
}

// ---------------------------------------------------------------------------
// Contentful rich text -> Lexical

const MARK_FORMAT: Record<string, number> = {
  bold: 1,
  italic: 2,
  strikethrough: 4,
  underline: 8,
  code: 16,
  subscript: 32,
  superscript: 64,
};

const block = (type: string, children: LexNode[], extra: Record<string, unknown> = {}): LexNode => ({
  type,
  children,
  direction: "ltr",
  format: "",
  indent: 0,
  version: 1,
  ...extra,
});

const nodeStats: Record<string, number> = {};

function convertText(node: CtfNode): LexNode[] {
  const format = (node.marks ?? []).reduce((sum, mark) => {
    const bit = MARK_FORMAT[mark.type];
    if (bit === undefined) warn(`Unknown text mark "${mark.type}" dropped`);
    return sum | (bit ?? 0);
  }, 0);
  const out: LexNode[] = [];
  (node.value ?? "").split("\n").forEach((part, index) => {
    if (index > 0) out.push({ type: "linebreak", version: 1 });
    if (part) {
      out.push({ type: "text", text: part, format, detail: 0, mode: "normal", style: "", version: 1 });
    }
  });
  return out;
}

function convertInlines(nodes: CtfNode[] = [], where: string): LexNode[] {
  const out: LexNode[] = [];
  for (const node of nodes) {
    nodeStats[node.nodeType] = (nodeStats[node.nodeType] ?? 0) + 1;
    switch (node.nodeType) {
      case "text":
        out.push(...convertText(node));
        break;
      case "hyperlink":
        out.push(
          block("link", convertInlines(node.content, where), {
            version: 3,
            fields: { linkType: "custom", url: node.data?.uri ?? "", newTab: false },
          }),
        );
        break;
      case "entry-hyperlink":
      case "asset-hyperlink":
        warn(`${where}: ${node.nodeType} kept as plain text`);
        out.push(...convertInlines(node.content, where));
        break;
      default:
        warn(`${where}: unsupported inline "${node.nodeType}" dropped`);
    }
  }
  return out;
}

/** Inline content of several paragraphs, joined by line breaks (list items, quotes). */
function paragraphsAsInline(nodes: CtfNode[] = [], where: string): LexNode[] {
  const out: LexNode[] = [];
  nodes.forEach((child, index) => {
    if (index > 0) out.push({ type: "linebreak", version: 1 });
    if (child.nodeType === "paragraph") out.push(...convertInlines(child.content, where));
    else warn(`${where}: "${child.nodeType}" inside a list item or quote dropped`);
  });
  return out;
}

function convertListItems(items: CtfNode[] = [], where: string): LexNode[] {
  const out: LexNode[] = [];
  let value = 1;
  for (const item of items) {
    nodeStats[item.nodeType] = (nodeStats[item.nodeType] ?? 0) + 1;
    const content = item.content ?? [];
    const paragraphs = content.filter((child) => child.nodeType !== "unordered-list" && child.nodeType !== "ordered-list");
    const lists = content.filter((child) => child.nodeType === "unordered-list" || child.nodeType === "ordered-list");
    out.push(block("listitem", paragraphsAsInline(paragraphs, where), { value: value++ }));
    // Lexical keeps a nested list in its own list item after the parent item.
    for (const list of lists) {
      out.push(block("listitem", convertBlocks([list], where), { value: value++ }));
    }
  }
  return out;
}

function convertBlocks(nodes: CtfNode[] = [], where: string): LexNode[] {
  const out: LexNode[] = [];
  for (const node of nodes) {
    nodeStats[node.nodeType] = (nodeStats[node.nodeType] ?? 0) + 1;
    const heading = /^heading-([1-6])$/.exec(node.nodeType);
    if (heading) {
      out.push(block("heading", convertInlines(node.content, where), { tag: `h${heading[1]}` }));
      continue;
    }
    switch (node.nodeType) {
      case "paragraph":
        out.push(block("paragraph", convertInlines(node.content, where), { textFormat: 0, textStyle: "" }));
        break;
      case "unordered-list":
      case "ordered-list": {
        const ordered = node.nodeType === "ordered-list";
        out.push(
          block("list", convertListItems(node.content, where), {
            listType: ordered ? "number" : "bullet",
            start: 1,
            tag: ordered ? "ol" : "ul",
          }),
        );
        break;
      }
      case "blockquote":
        out.push(block("quote", paragraphsAsInline(node.content, where)));
        break;
      case "hr":
        out.push({ type: "horizontalrule", version: 1 });
        break;
      case "table":
        out.push(
          block(
            "table",
            (node.content ?? []).map((row) => {
              nodeStats[row.nodeType] = (nodeStats[row.nodeType] ?? 0) + 1;
              return block(
                "tablerow",
                (row.content ?? []).map((cell) => {
                  nodeStats[cell.nodeType] = (nodeStats[cell.nodeType] ?? 0) + 1;
                  const cellBlocks = convertBlocks(cell.content, where);
                  return block("tablecell", cellBlocks.length ? cellBlocks : [block("paragraph", [], { textFormat: 0, textStyle: "" })], {
                    headerState: cell.nodeType === "table-header-cell" ? 1 : 0,
                    colSpan: 1,
                    rowSpan: 1,
                    backgroundColor: null,
                  });
                }),
              );
            }),
          ),
        );
        break;
      default:
        warn(`${where}: unsupported block "${node.nodeType}" dropped`);
    }
  }
  return out;
}

function toLexical(document: CtfNode | undefined, where: string) {
  return {
    root: block("root", convertBlocks(document?.content, where)),
  };
}

// ---------------------------------------------------------------------------
// Payload writes

/**
 * A new object for every call. The S3 plugin stores a "skip upload" flag on the
 * context it is given, so a shared object silently drops every file after the first.
 */
const newContext = () => ({ disableRevalidate: true });

async function findByContentfulId(payload: Payload, collection: "categories" | "media" | "posts", id: string) {
  const { docs } = await payload.find({
    collection,
    where: { contentfulId: { equals: id } },
    limit: 1,
    depth: 0,
    draft: collection === "posts" ? true : undefined,
    overrideAccess: true,
  });
  return docs[0] as { id: number } | undefined;
}

/** Payload stamps createdAt/updatedAt on write; put Contentful's dates back. */
async function restoreTimestamps(payload: Payload, table: string, id: number, sys: CtfSys) {
  await payload.db.drizzle.execute(
    sql`UPDATE ${sql.identifier(table)} SET created_at = ${sys.createdAt}, updated_at = ${sys.updatedAt} WHERE id = ${id}`,
  );
}

/**
 * Over the internet a connection can drop mid-import. Without listeners pg turns
 * that into a crash; with them the pool replaces the connection and we retry.
 */
function surviveDroppedConnections(payload: Payload) {
  const { pool } = payload.db;
  const onDrop = (error: Error) => console.warn(`  database connection dropped: ${error.message}`);
  pool.on("error", onDrop);
  pool.on("connect", (client) => client.on("error", () => {}));
}

/** Safe to repeat: everything is matched on its Contentful id. */
async function withRetry<T>(label: string, run: () => Promise<T>, attempts = 4): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (attempt >= attempts) throw error;
      console.warn(`  retrying ${label}: ${errorMessage(error)}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
    }
  }
}

async function upsertCategory(payload: Payload, entry: CtfCategory) {
  const data = {
    label: entry.fields.label,
    slug: entry.fields.slug,
    description: entry.fields.description ?? null,
    contentfulId: entry.sys.id,
  };
  const existing = await findByContentfulId(payload, "categories", entry.sys.id);
  const doc = existing
    ? await payload.update({ collection: "categories", id: existing.id, data, context: newContext() })
    : await payload.create({ collection: "categories", data, context: newContext() });
  await restoreTimestamps(payload, "categories", doc.id, entry.sys);
  return doc.id;
}

async function upsertMedia(payload: Payload, asset: CtfAsset) {
  const existing = await findByContentfulId(payload, "media", asset.sys.id);
  if (existing) return existing.id;

  const file = asset.fields.file;
  if (!file?.url) throw new Error(`Asset ${asset.sys.id} has no file`);
  const res = await fetch(file.url.startsWith("//") ? `https:${file.url}` : file.url);
  if (!res.ok) throw new Error(`Download failed (${res.status}) for asset ${asset.sys.id}`);
  const data = Buffer.from(await res.arrayBuffer());

  const doc = await payload.create({
    collection: "media",
    data: {
      alt: asset.fields.description || asset.fields.title || "",
      contentfulId: asset.sys.id,
    },
    file: { data, mimetype: file.contentType, name: file.fileName, size: data.length },
    context: newContext(),
  });
  return doc.id;
}

// ---------------------------------------------------------------------------

async function main() {
  if (!space || !token) {
    throw new Error("Set CONTENTFUL_SPACE_ID and CONTENTFUL_DELIVERY_ACCESS_TOKEN");
  }

  console.log(`Reading Contentful space ${space} (${environment})...`);
  const [categories, posts, assets] = await Promise.all([
    fetchAll<CtfCategory>("/entries?content_type=category&include=0"),
    fetchAll<CtfPost>("/entries?content_type=post&include=0&order=sys.createdAt"),
    fetchAll<CtfAsset>("/assets?"),
  ]);
  const assetById = new Map(assets.map((asset) => [asset.sys.id, asset]));
  const categoryById = new Map(categories.map((category) => [category.sys.id, category]));
  console.log(`Found ${categories.length} categories, ${posts.length} posts, ${assets.length} assets.`);

  // Convert everything first so problems show up before anything is written.
  const slugs = new Map<string, string>();
  const prepared = posts.map((post) => {
    const where = `post "${post.fields.slug ?? post.sys.id}"`;
    const slug = post.fields.slug?.trim();
    if (!slug) warn(`${where}: no slug`);
    else if (slugs.has(slug)) warn(`${where}: slug also used by ${slugs.get(slug)}`);
    else slugs.set(slug, post.sys.id);

    if (!categoryById.has(post.fields.category?.sys.id)) warn(`${where}: category not found`);
    if (!assetById.has(post.fields.coverImage?.sys.id)) warn(`${where}: cover image not found`);

    const faqs = (post.fields.faqs ?? [])
      .filter((faq) => faq?.question?.trim() && faq?.answer?.trim())
      .map((faq) => ({ question: faq.question!.trim(), answer: faq.answer!.trim() }));

    return {
      post,
      slug,
      content: toLexical(post.fields.content, where),
      faqs,
      // Same order the site used to pick the shown publish date. Contentful dates
      // are date-only (2026-12-04); pin them to UTC midnight so the server's time
      // zone cannot move them to the previous day.
      publishDate: new Date(
        post.fields.publishDate || post.sys.publishedAt || post.sys.updatedAt || post.sys.createdAt,
      ).toISOString(),
    };
  });

  console.log("Rich text nodes converted:", nodeStats);
  if (DRY_RUN) {
    console.log(`\nDry run: nothing written. ${warnings.length} warning(s).`);
    return;
  }

  const payload = await getPayload({ config });
  surviveDroppedConnections(payload);

  const categoryIds = new Map<string, number>();
  for (const category of categories) {
    categoryIds.set(
      category.sys.id,
      await withRetry(category.fields.slug, () => upsertCategory(payload, category)),
    );
  }
  console.log(`Categories: ${categoryIds.size}`);

  let created = 0;
  let updated = 0;
  const failed: string[] = [];
  for (const [index, item] of prepared.entries()) {
    const { post } = item;
    const label = `[${index + 1}/${prepared.length}] ${item.slug ?? post.sys.id}`;
    try {
      const categoryId = categoryIds.get(post.fields.category?.sys.id);
      const asset = assetById.get(post.fields.coverImage?.sys.id);
      if (!item.slug || !categoryId || !asset) throw new Error("missing slug, category or cover image");

      const coverImage = await withRetry(label, () => upsertMedia(payload, asset));
      const data = {
        title: post.fields.title,
        slug: item.slug,
        category: categoryId,
        coverImage,
        excerpt: post.fields.excerpt,
        content: item.content as unknown as Post["content"],
        tags: post.fields.tags ?? null,
        keywords: post.fields.keywords ?? null,
        publishDate: item.publishDate,
        faqs: item.faqs,
        contentfulId: post.sys.id,
        _status: "published" as const,
      };

      const existing = await withRetry(label, async () => {
        const found = await findByContentfulId(payload, "posts", post.sys.id);
        const doc = found
          ? await payload.update({ collection: "posts", id: found.id, data, draft: false, context: newContext() })
          : await payload.create({ collection: "posts", data, draft: false, context: newContext() });
        await restoreTimestamps(payload, "posts", doc.id, post.sys);
        return found;
      });
      if (existing) updated += 1;
      else created += 1;
      console.log(`  ${existing ? "updated" : "created"} ${label}`);
    } catch (error) {
      failed.push(`${label}: ${errorMessage(error)}`);
      console.error(`  x ${label}: ${errorMessage(error)}`);
    }
  }

  console.log(`\nPosts: ${created} created, ${updated} updated, ${failed.length} failed.`);
  if (warnings.length) console.log(`${warnings.length} warning(s), listed above.`);
  if (failed.length) {
    console.log("Failed:\n" + failed.map((line) => `  ${line}`).join("\n"));
    process.exitCode = 1;
  }
  console.log("Clear the site cache afterwards: POST /api/revalidate");
}

await main();
process.exit(process.exitCode ?? 0);
