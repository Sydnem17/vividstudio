import { Fragment, type ReactNode } from "react";
import { isSafeHref } from "./text";

export { isSafeHref, toPlainText, wordCount } from "./text";

/**
 * A deliberately tiny inline syntax: **bold**, _italic_, `code` and
 * [text](url). Authors get emphasis without a rich-text editor that can smuggle
 * arbitrary markup — and therefore arbitrary accessibility problems — into the
 * published output. Everything below builds React nodes, so escaping is free.
 */

const PATTERN = /(\*\*[^*]+\*\*|_[^_]+_|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

export function renderInline(text: string): ReactNode {
  if (!text) return null;
  const parts = text.split(PATTERN).filter((part) => part !== "");

  return parts.map((part, index) => {
    const key = `${index}-${part.slice(0, 8)}`;

    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("_") && part.endsWith("_") && part.length > 2) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={key}>{part.slice(1, -1)}</code>;
    }

    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const [, label, href] = link;
      if (!isSafeHref(href)) return <Fragment key={key}>{label}</Fragment>;
      const external = /^https?:/i.test(href);
      return (
        <a
          key={key}
          href={href}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {label}
          {external ? <span className="vs-sr-only"> (opens in a new tab)</span> : null}
        </a>
      );
    }

    return <Fragment key={key}>{part}</Fragment>;
  });
}

/** Paragraph-aware body text: blank lines separate paragraphs. */
export function renderParagraphs(text: string, className?: string): ReactNode {
  const paragraphs = text.split(/\n{2,}/).filter((paragraph) => paragraph.trim() !== "");
  if (paragraphs.length === 0) return null;
  return paragraphs.map((paragraph, index) => (
    <p key={index} className={className}>
      {renderInline(paragraph.trim())}
    </p>
  ));
}
