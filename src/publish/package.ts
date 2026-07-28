import JSZip from "jszip";
import type { Course } from "@/schema/course";
import { slugify } from "@/schema/factories";
import { estimateSuspend, type SuspendEstimate } from "@/runtime/estimate";
import { bundleAssets } from "./assets";
import { renderCourseHtml } from "./html";
import { buildManifest } from "./manifest";
import { runPreflight, type PreflightReport } from "./preflight";

export { estimateSuspend } from "@/runtime/estimate";

export type PublishTarget = "scorm12" | "web";

export interface PublishResult {
  filename: string;
  bytes: Uint8Array;
  report: PreflightReport;
  /** Worst-case resume payload for this course, against the 4,096 ceiling. */
  suspendEstimate: SuspendEstimate;
  /** What travelled with the course, and what could not be found. */
  assets: { count: number; totalBytes: number; missing: string[] };
  /** Compressed package size — LMSs impose upload limits. */
  packageBytes: number;
}

const ENTRY = "index.html";

export async function publish(course: Course, target: PublishTarget): Promise<PublishResult> {
  const report = runPreflight(course);
  const assets = await bundleAssets(course);
  const html = await renderCourseHtml(course, {
    suspendBudget: target === "scorm12" ? 3800 : 30000,
    resolveAsset: assets.resolver,
  });

  const zip = new JSZip();
  zip.file(ENTRY, html);
  for (const asset of assets.files) {
    zip.file(asset.path, asset.data);
  }

  if (target === "scorm12") {
    // imsmanifest.xml at the ZIP root, exact case. An LMS looks for
    // ./imsmanifest.xml and will reject a package that nests it in a folder.
    // Every file in the package is declared, assets included.
    zip.file(
      "imsmanifest.xml",
      buildManifest(course, {
        entryPoint: ENTRY,
        files: [ENTRY, ...assets.files.map((asset) => asset.path)],
      }),
    );
    zip.file("README.txt", scormReadme(course));
  } else {
    zip.file("README.txt", webReadme(course));
  }

  const bytes = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });

  const slug = slugify(course.title) || "course";
  const suffix = target === "scorm12" ? "scorm12" : "web";

  return {
    filename: `${slug}-v${course.version}-${suffix}.zip`,
    bytes,
    report,
    suspendEstimate: estimateSuspend(course),
    assets: {
      count: assets.files.length,
      totalBytes: assets.totalBytes,
      missing: assets.missing,
    },
    packageBytes: bytes.byteLength,
  };
}

function scormReadme(course: Course): string {
  return `${course.title}
Published by Vivid Studio — SCORM 1.2

Upload this ZIP file to your LMS exactly as it is.
Do not unzip it first: some browsers unzip downloads automatically, and an
unzipped folder will not import.

Before going live, test it in SCORM Cloud (cloud.scorm.com) — launch, exit
part-way, relaunch, and confirm it resumes where you left off, then complete it
and confirm the status and score arrive.

Standard: SCORM 1.2
Entry point: ${ENTRY}
Completion rule: ${course.completion.rule}
Pass mark: ${course.completion.masteryScore}%
`;
}

function webReadme(course: Course): string {
  return `${course.title}
Published by Vivid Studio — standalone web

Open ${ENTRY} in a browser, or upload the contents of this ZIP to any web host.
Everything is contained in the one HTML file, so it also works from a USB drive
or a shared folder. Progress is stored in the browser on the learner's device.
`;
}
