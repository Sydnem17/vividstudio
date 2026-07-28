import { renderToReadableStream } from "react-dom/server.edge";
import { CourseDocument } from "@/renderer/CourseDocument";
import { passthroughResolver, type AssetResolver } from "@/renderer/assets";
import { learnerCss } from "@/renderer/styles";
import type { Course } from "@/schema/course";
import { buildRuntime } from "@/runtime/model";
import { playerScript } from "./bundle";

export interface HtmlOptions {
  /** SCORM packages get a smaller suspend budget than a standalone page needs. */
  suspendBudget?: number;
  /**
   * Turns `asset:` references into URLs for this destination — app routes for
   * the preview, relative paths for a package.
   */
  resolveAsset?: AssetResolver;
}

/**
 * One self-contained HTML document: markup, styles, runtime model and player.
 * The same output is the standalone web export and the entry point of the
 * SCORM package — only the suspend budget differs.
 */
export async function renderCourseHtml(course: Course, options: HtmlOptions = {}): Promise<string> {
  const runtime = buildRuntime(course, options.suspendBudget ?? 3800);
  const body = await renderToString(
    <CourseDocument course={course} resolveAsset={options.resolveAsset ?? passthroughResolver} />,
  );
  const css = learnerCss(course.theme);
  const script = await playerScript();

  return `<!doctype html>
<html lang="${escapeAttribute(course.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Vivid Studio">
<title>${escapeHtml(course.title)}</title>
<style>${css}</style>
</head>
<body>
${body}
<script type="application/json" id="vs-runtime">${escapeJsonForScript(runtime)}</script>
<script>${script}</script>
</body>
</html>`;
}

/**
 * Renders the tree to a static HTML string.
 *
 * `renderToStaticMarkup` lives only in React's legacy server build, which the
 * App Router refuses to bundle, so the published markup is produced by draining
 * the streaming renderer instead. The output is the same static HTML: the
 * document carries no React runtime and is never hydrated.
 */
async function renderToString(element: React.ReactElement): Promise<string> {
  const stream = await renderToReadableStream(element);
  await stream.allReady;

  const decoder = new TextDecoder();
  const reader = stream.getReader();
  let html = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    html += decoder.decode(value, { stream: true });
  }
  return html + decoder.decode();
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );
}

function escapeAttribute(value: string): string {
  return value.replace(/["<>&]/g, "");
}

/** Prevents a `</script>` inside course data from ending the block early. */
function escapeJsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/-->/g, "--\\u003e");
}
