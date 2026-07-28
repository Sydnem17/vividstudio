import { NextResponse } from "next/server";
import { publish, type PublishTarget } from "@/publish/package";
import { runPreflight } from "@/publish/preflight";
import { estimateSuspend } from "@/publish/package";
import { getCourse } from "@/server/store";

type Params = { params: Promise<{ id: string }> };

/**
 * GET  → the preflight report and resume-size estimate, for the Publish panel.
 * POST → the package itself.
 */
export async function GET(_request: Request, { params }: Params) {
  const course = await getCourse((await params).id);
  if (!course) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    report: runPreflight(course),
    suspendEstimate: estimateSuspend(course),
  });
}

export async function POST(request: Request, { params }: Params) {
  const course = await getCourse((await params).id);
  if (!course) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const target = (new URL(request.url).searchParams.get("target") ?? "scorm12") as PublishTarget;
  if (target !== "scorm12" && target !== "web") {
    return NextResponse.json({ error: "Unknown publish target" }, { status: 400 });
  }

  const result = await publish(course, target);
  return new NextResponse(result.bytes as unknown as BodyInit, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${result.filename}"`,
      "x-vivid-preflight": JSON.stringify(result.report.counts),
      "x-vivid-suspend-chars": String(result.suspendEstimate.characters),
    },
  });
}
