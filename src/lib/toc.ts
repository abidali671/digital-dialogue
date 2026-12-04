import type { SerializedLexicalNode } from "@payloadcms/richtext-lexical/lexical";
import { slugifyKeyword } from "@/lib/keywords";
import type { RichTextDocument } from "@/types";

export type TocHeading = {
  id: string;
  text: string;
  level: 2;
};

/** The parts of a serialized Lexical node the site reads. */
export type LexicalNode = SerializedLexicalNode & {
  children?: LexicalNode[];
  text?: string;
  format?: number | string;
  tag?: string;
  fields?: { url?: string; newTab?: boolean; linkType?: string };
  headerState?: number;
  colSpan?: number;
  rowSpan?: number;
};

const MIN_TOC_HEADINGS = 3;

/** Plain text of a node and its children. Line breaks become spaces. */
export function lexicalText(node: LexicalNode): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "linebreak" || node.type === "tab") return " ";
  return (node.children ?? []).map(lexicalText).join("");
}

export function headingPlainText(node: LexicalNode): string {
  return lexicalText(node).replace(/\s+/g, " ").trim();
}

export function uniqueHeadingId(
  text: string,
  used: Record<string, number>
): string {
  const base = slugifyKeyword(text) || "section";
  const count = used[base] || 0;
  used[base] = count + 1;
  return count === 0 ? base : `${base}-${count + 1}`;
}

/** H2 entries for the table of contents. H3 ids are counted so ids match the article. */
export function extractToc(document?: RichTextDocument): TocHeading[] {
  const root = document?.root as LexicalNode | undefined;
  if (!root?.children) return [];

  const used: Record<string, number> = {};
  const headings: TocHeading[] = [];

  const walk = (nodes: LexicalNode[]) => {
    for (const node of nodes) {
      if (node.type === "heading" && (node.tag === "h2" || node.tag === "h3")) {
        const text = headingPlainText(node);
        if (text) {
          const id = uniqueHeadingId(text, used);
          if (node.tag === "h2") {
            headings.push({ id, text, level: 2 });
          }
        }
      }
      if (node.children) walk(node.children);
    }
  };

  walk(root.children);
  return headings;
}

export function shouldShowToc(headings: TocHeading[]) {
  return headings.length >= MIN_TOC_HEADINGS;
}
