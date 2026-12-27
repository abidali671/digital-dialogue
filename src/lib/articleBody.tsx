import { Fragment } from "react";
import { convertLexicalNodesToJSX } from "@payloadcms/richtext-lexical/react";
import InlineToolTeaser, {
  getInlineTeaser,
} from "@/components/article/InlineToolTeaser";
import { createRichTextConverters, internalPath } from "@/lib/richText";
import type { LexicalNode } from "@/lib/toc";
import type { RichTextDocument } from "@/types";

function walkLinks(node: LexicalNode, found: string[]) {
  if (node.type === "link" || node.type === "autolink") {
    const path = internalPath(node.fields?.url ?? "");
    if (path?.startsWith("/tools/")) found.push(path.split("?")[0]);
  }
  node.children?.forEach((child) => walkLinks(child, found));
}

function firstToolHref(node: LexicalNode) {
  const found: string[] = [];
  walkLinks(node, found);
  return found.find((href) => getInlineTeaser(href));
}

/** Article body, with a tool teaser after the first block that links to a tool. */
export function renderArticleBody(document: RichTextDocument) {
  const usedHeadingIds: Record<string, number> = {};
  const converters = createRichTextConverters(usedHeadingIds);
  const root = document.root as LexicalNode;
  let placed = false;
  let insertedHref: string | null = null;

  const nodes = (root.children ?? []).map((node, index) => {
    const href = !placed ? firstToolHref(node) : null;
    const teaser = href ? getInlineTeaser(href) : null;
    if (teaser) {
      placed = true;
      insertedHref = teaser.href;
    }
    return (
      <Fragment key={index}>
        {convertLexicalNodesToJSX({
          converters,
          disableIndent: true,
          disableTextAlign: true,
          nodes: [node],
          parent: root,
        })}
        {teaser ? <InlineToolTeaser href={teaser.href} /> : null}
      </Fragment>
    );
  });

  return { nodes, insertedHref };
}
