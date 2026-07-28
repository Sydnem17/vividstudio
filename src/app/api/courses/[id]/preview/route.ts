import { NextResponse } from "next/server";
import { renderCourseHtml } from "@/publish/html";
import { editorResolver } from "@/renderer/assets";
import { getCourse } from "@/server/store";

type Params = { params: Promise<{ id: string }> };

/**
 * The exact HTML that gets published, served for the in-app preview. Previewing
 * the real artefact — rather than a separate editor rendering — is what makes
 * "it looked fine in preview" a claim worth trusting.
 */
export async function GET(_request: Request, { params }: Params) {
  const course = await getCourse((await params).id);
  if (!course) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Assets are served by the app here rather than copied, so a preview costs
  // nothing and always reflects the current upload.
  const html = await renderCourseHtml(course, {
    suspendBudget: 3800,
    resolveAsset: editorResolver(course.id),
  });
  return new NextResponse(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
