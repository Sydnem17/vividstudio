import { NextResponse } from "next/server";
import { renderCourseHtml } from "@/publish/html";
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

  const html = await renderCourseHtml(course, { suspendBudget: 3800 });
  return new NextResponse(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
