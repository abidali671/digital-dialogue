import type { ReactNode } from "react";
import Link from "next/link";
import {
  defaultJSXConverters,
  type JSXConverters,
} from "@payloadcms/richtext-lexical/react";
import CopyCodeButton from "@/components/CopyCodeButton";
import {
  headingPlainText,
  uniqueHeadingId,
  type LexicalNode,
} from "@/lib/toc";

const SITE_HOSTS = new Set(["digitaldialogue.pk", "www.digitaldialogue.pk"]);
const SAFE_SCHEME = /^(https?:|mailto:|tel:|#|\/)/i;

/** Lexical text format bit for inline code. */
const IS_CODE = 16;

/** Site paths use Next.js Link. External, mail, and same-page hashes stay anchors. */
export function internalPath(uri: string): string | null {
  const value = uri.trim();
  if (
    !value ||
    value.startsWith("#") ||
    value.startsWith("mailto:") ||
    value.startsWith("tel:")
  ) {
    return null;
  }
  if (value.startsWith("/") && !value.startsWith("//")) return value;

  try {
    const url = new URL(value);
    if (!SITE_HOSTS.has(url.hostname)) return null;
    return `${url.pathname}${url.search}${url.hash}` || "/";
  } catch {
    return null;
  }
}

function hasCodeFormat(node: LexicalNode) {
  return typeof node.format === "number" && (node.format & IS_CODE) !== 0;
}

/**
 * Old Contentful posts mark whole code blocks as inline code inside a paragraph.
 * Treat such paragraphs as real code blocks so line breaks survive.
 */
function codeBlockText(node: LexicalNode): string | null {
  const children = node.children ?? [];
  if (!children.length) return null;
  if (!children.every((child) => child.type === "text" || child.type === "linebreak")) {
    return null;
  }
  const texts = children.filter((child) => child.type === "text");
  const hasCode = texts.some(hasCodeFormat);
  const onlyCode = texts.every(
    (text) => (text.text ?? "").trim() === "" || hasCodeFormat(text),
  );
  if (!hasCode || !onlyCode) return null;

  return children
    .map((child) => (child.type === "linebreak" ? "\n" : child.text ?? ""))
    .join("")
    .replace(/^\n+|\n+$/g, "");
}

function renderLink(url: string, children: ReactNode, newTab?: boolean) {
  const uri = url.trim();
  const path = internalPath(uri);
  if (path) return <Link href={path}>{children}</Link>;
  if (!SAFE_SCHEME.test(uri)) return <>{children}</>;
  const external = /^https?:/i.test(uri);
  return (
    <a
      href={uri}
      {...(external ? { rel: "noopener noreferrer" } : {})}
      {...(newTab ? { target: "_blank" } : {})}
    >
      {children}
    </a>
  );
}

/**
 * Converters for Payload Lexical rich text. Markup matches what the Contentful
 * renderer produced (list items and table cells wrap their text in <p>), so the
 * article CSS keeps working. Heading ids are tracked in `usedHeadingIds` so they
 * match the table of contents.
 */
export function createRichTextConverters(
  usedHeadingIds: Record<string, number> = {},
): JSXConverters {
  return {
    ...defaultJSXConverters,
    paragraph: ({ node, nodesToJSX }) => {
      const code = codeBlockText(node as LexicalNode);
      if (code === null) {
        return <p>{nodesToJSX({ nodes: node.children })}</p>;
      }
      return (
        <div className="code-block">
          <pre>
            <code>{code}</code>
          </pre>
          <div className="code-block-toolbar">
            <CopyCodeButton text={code} />
          </div>
        </div>
      );
    },
    heading: ({ node, nodesToJSX }) => {
      const children = nodesToJSX({ nodes: node.children });
      const Tag = (["h1", "h2", "h3", "h4", "h5", "h6"].includes(node.tag)
        ? node.tag
        : "h2") as "h2";
      if (node.tag !== "h2" && node.tag !== "h3") return <Tag>{children}</Tag>;
      const text = headingPlainText(node as LexicalNode);
      const id = text ? uniqueHeadingId(text, usedHeadingIds) : undefined;
      return <Tag id={id}>{children}</Tag>;
    },
    link: ({ node, nodesToJSX }) =>
      renderLink(
        node.fields.url ?? "",
        nodesToJSX({ nodes: node.children }),
        node.fields.newTab,
      ),
    autolink: ({ node, nodesToJSX }) =>
      renderLink(
        node.fields.url ?? "",
        nodesToJSX({ nodes: node.children }),
        node.fields.newTab,
      ),
    list: ({ node, nodesToJSX }) => {
      const Tag = node.tag === "ol" ? "ol" : "ul";
      // Lexical keeps a nested list in its own list item. Fold it into the
      // previous item, as nested lists were in Contentful.
      const items: { inline: LexicalNode[]; nested: LexicalNode[] }[] = [];
      for (const item of node.children as LexicalNode[]) {
        const children = item.children ?? [];
        const nested = children.filter((child) => child.type === "list");
        const inline = children.filter((child) => child.type !== "list");
        const previous = items[items.length - 1];
        if (!inline.length && nested.length && previous) {
          previous.nested.push(...nested);
        } else {
          items.push({ inline, nested });
        }
      }
      return (
        <Tag>
          {items.map((item, index) => (
            <li key={index}>
              {item.inline.length ? (
                <p>{nodesToJSX({ nodes: item.inline })}</p>
              ) : null}
              {item.nested.length ? nodesToJSX({ nodes: item.nested }) : null}
            </li>
          ))}
        </Tag>
      );
    },
    table: ({ node, nodesToJSX }) => (
      <table>
        <tbody>{nodesToJSX({ nodes: node.children })}</tbody>
      </table>
    ),
    tablerow: ({ node, nodesToJSX }) => (
      <tr>{nodesToJSX({ nodes: node.children })}</tr>
    ),
    tablecell: ({ node, nodesToJSX }) => {
      const Cell = (node.headerState ?? 0) > 0 ? "th" : "td";
      return (
        <Cell
          colSpan={node.colSpan && node.colSpan > 1 ? node.colSpan : undefined}
          rowSpan={node.rowSpan && node.rowSpan > 1 ? node.rowSpan : undefined}
        >
          {nodesToJSX({ nodes: node.children })}
        </Cell>
      );
    },
  };
}
