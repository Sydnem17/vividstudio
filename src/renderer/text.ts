/**
 * Pure text helpers for the inline syntax. Kept free of JSX so that preflight,
 * the PDF outline and the tests can use them without a React runtime.
 */

/** Blocks javascript:, data: and vbscript: URLs; anything else is the author's call. */
export function isSafeHref(href: string): boolean {
  const trimmed = href.trim().toLowerCase();
  return !(
    trimmed.startsWith("javascript:") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("vbscript:")
  );
}

/** Plain-text projection, used for alt-text checks, search and the PDF outline. */
export function toPlainText(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
    .replace(/[*_`]/g, "")
    .trim();
}

/** Rough word count, for reflection minimums and readability reporting. */
export function wordCount(text: string): number {
  const plain = toPlainText(text);
  return plain === "" ? 0 : plain.split(/\s+/).length;
}
