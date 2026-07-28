import { describe, expect, it } from "vitest";
import { buildManifest, sanitiseIdentifier } from "@/publish/manifest";
import { course } from "./fixtures";

const options = { entryPoint: "index.html", files: ["index.html"] };

describe("identifier sanitising", () => {
  it("produces a valid XML name", () => {
    expect(sanitiseIdentifier("Working Safely (2026)")).toBe("Working-Safely--2026-");
    expect(sanitiseIdentifier("2026-course")).toBe("course");
    expect(sanitiseIdentifier("!!!")).toBe("vivid-course");
  });
});

describe("SCORM 1.2 manifest", () => {
  it("declares the 1.2 schema and a single SCO resource", () => {
    const xml = buildManifest(course(), options);
    expect(xml).toContain("<schema>ADL SCORM</schema>");
    expect(xml).toContain("<schemaversion>1.2</schemaversion>");
    expect(xml).toContain('adlcp:scormtype="sco"');
    expect(xml).toContain('href="index.html"');
    expect(xml).toContain('<file href="index.html" />');
  });

  it("points the organization at itself and the item at the resource", () => {
    const xml = buildManifest(course(), options);
    expect(xml).toContain('<organizations default="working-safely-org">');
    expect(xml).toContain('<organization identifier="working-safely-org">');
    expect(xml).toContain('identifierref="working-safely-res"');
    expect(xml).toContain('<resource identifier="working-safely-res"');
  });

  it("omits masteryscore when completion does not depend on a score", () => {
    const xml = buildManifest(course({ completion: { rule: "allLessons", masteryScore: 80 } }), options);
    expect(xml).not.toContain("masteryscore");
  });

  it("declares masteryscore on the item — SCORM 1.2 does not inherit it", () => {
    const xml = buildManifest(course({ completion: { rule: "score", masteryScore: 75 } }), options);
    expect(xml).toContain("<adlcp:masteryscore>75</adlcp:masteryscore>");
    const itemStart = xml.indexOf("<item ");
    const itemEnd = xml.indexOf("</item>");
    expect(xml.indexOf("masteryscore")).toBeGreaterThan(itemStart);
    expect(xml.indexOf("masteryscore")).toBeLessThan(itemEnd);
  });

  it("clamps an out-of-range pass mark", () => {
    const xml = buildManifest(course({ completion: { rule: "score", masteryScore: 250 } }), options);
    expect(xml).toContain("<adlcp:masteryscore>100</adlcp:masteryscore>");
  });

  it("escapes titles that would otherwise break the XML", () => {
    const xml = buildManifest(course({ title: 'Safety & "Risk" <Level 2>' }), options);
    expect(xml).toContain("Safety &amp; &quot;Risk&quot; &lt;Level 2&gt;");
    expect(xml).not.toContain("<Level 2>");
  });
});
