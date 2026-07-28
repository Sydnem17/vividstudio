import type { Course } from "@/schema/course";
import { slugify } from "@/schema/factories";

/**
 * SCORM 1.2 `imsmanifest.xml`.
 *
 * Two details cause most failed uploads, and both are handled here:
 *  - the manifest must sit at the ZIP root with exactly this filename;
 *  - `adlcp:masteryscore` is declared per `<item>` in 1.2 — it is not inherited
 *    from the organization, so a course-level declaration is silently ignored.
 */

export interface ManifestOptions {
  entryPoint: string;
  /** Every file in the package, relative to the root, for <resource><file>. */
  files: string[];
}

export function buildManifest(course: Course, options: ManifestOptions): string {
  const identifier = sanitiseIdentifier(course.identifier || slugify(course.title) || "vivid-course");
  const organizationId = `${identifier}-org`;
  const resourceId = `${identifier}-res`;
  const itemId = `${identifier}-item`;
  const scored = course.completion.rule !== "allLessons";

  const files = options.files
    .map((file) => `        <file href="${escapeXml(file)}" />`)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="${escapeXml(identifier)}" version="${escapeXml(course.version)}"
  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd
                      http://www.imsglobal.org/xsd/imsmd_rootv1p2p1 imsmd_rootv1p2p1.xsd
                      http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
  </metadata>
  <organizations default="${escapeXml(organizationId)}">
    <organization identifier="${escapeXml(organizationId)}">
      <title>${escapeXml(course.title)}</title>
      <item identifier="${escapeXml(itemId)}" identifierref="${escapeXml(resourceId)}" isvisible="true">
        <title>${escapeXml(course.title)}</title>
${scored ? `        <adlcp:masteryscore>${clampScore(course.completion.masteryScore)}</adlcp:masteryscore>\n` : ""}      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="${escapeXml(resourceId)}" type="webcontent" adlcp:scormtype="sco" href="${escapeXml(options.entryPoint)}">
${files}
    </resource>
  </resources>
</manifest>
`;
}

/** Manifest identifiers must be XML NMTOKENs: no spaces, must not start with a digit. */
export function sanitiseIdentifier(value: string): string {
  const cleaned = value.replace(/[^A-Za-z0-9._-]/g, "-").replace(/^[^A-Za-z_]+/, "");
  return cleaned || "vivid-course";
}

function clampScore(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function escapeXml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char] ?? char,
  );
}
