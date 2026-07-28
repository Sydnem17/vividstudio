import { describe, expect, it } from "vitest";
import {
  assetIdOf,
  assetRef,
  collectAssetIds,
  editorResolver,
  isAssetRef,
  packageResolver,
  passthroughResolver,
} from "@/renderer/assets";
import { allImageSources } from "@/schema/course";
import { runPreflight } from "@/publish/preflight";
import { course, lesson } from "./fixtures";

describe("asset references", () => {
  it("recognises uploaded refs and leaves URLs alone", () => {
    expect(isAssetRef(assetRef("ast_1"))).toBe(true);
    expect(isAssetRef("https://example.com/a.png")).toBe(false);
    expect(assetIdOf("asset:ast_1")).toBe("ast_1");
    expect(assetIdOf("https://example.com/a.png")).toBeNull();
  });

  it("resolves to app routes in the editor", () => {
    const resolve = editorResolver("crs_1");
    expect(resolve("asset:ast_1")).toBe("/api/courses/crs_1/assets/ast_1");
    // External images must survive untouched.
    expect(resolve("https://example.com/a.png")).toBe("https://example.com/a.png");
  });

  it("resolves to relative paths inside a package", () => {
    const resolve = packageResolver({ ast_1: "assets/ast_1.png" });
    expect(resolve("asset:ast_1")).toBe("assets/ast_1.png");
    expect(resolve("https://example.com/a.png")).toBe("https://example.com/a.png");
    // An unknown id yields empty rather than a broken absolute path.
    expect(resolve("asset:missing")).toBe("");
  });

  it("passes everything through when no resolver is supplied", () => {
    expect(passthroughResolver("asset:ast_1")).toBe("asset:ast_1");
  });

  it("de-duplicates ids and ignores non-asset sources", () => {
    expect(
      collectAssetIds(["asset:a", "https://x/y.png", "asset:a", "asset:b", ""]),
    ).toEqual(["a", "b"]);
  });
});

describe("collecting images from a course", () => {
  it("finds images on image blocks, decisions and process steps", () => {
    const withImages = course({
      sections: [
        {
          id: "s",
          title: "S",
          lessons: [
            lesson("l1", "L", [
              { id: "i1", type: "image", src: "asset:a", alt: "A", decorative: false, width: "wide" },
              {
                id: "st1",
                type: "steps",
                title: "",
                steps: [
                  { id: "s1", title: "One", body: "", image: { src: "asset:b", alt: "B" } },
                  { id: "s2", title: "Two", body: "" },
                ],
              },
              {
                id: "sc1",
                type: "scenario",
                situation: "x",
                prompt: "?",
                allowRetry: true,
                scoreKey: "",
                outcomeId: null,
                image: { src: "asset:c", alt: "C" },
                choices: [
                  { id: "c1", text: "a", consequence: "y", why: "", scoreDelta: 0, quality: "best", destination: null },
                  { id: "c2", text: "b", consequence: "y", why: "", scoreDelta: 0, quality: "poor", destination: null },
                ],
              },
            ]),
          ],
        },
      ],
    });

    expect(collectAssetIds(allImageSources(withImages))).toEqual(["a", "b", "c"]);
  });

  it("returns nothing for a course with no images", () => {
    expect(allImageSources(course())).toEqual([]);
  });
});

describe("preflight for images beyond the image block", () => {
  const withStepImage = (alt: string) =>
    course({
      sections: [
        {
          id: "s",
          title: "S",
          lessons: [
            lesson("l1", "L", [
              {
                id: "st1",
                type: "steps",
                title: "",
                steps: [{ id: "s1", title: "One", body: "", image: { src: "asset:b", alt } }],
              },
            ]),
          ],
        },
      ],
    });

  it("blocks a step image with no alternative text", () => {
    const findings = runPreflight(withStepImage("")).findings;
    expect(findings.some((finding) => finding.id.startsWith("step-image-no-alt"))).toBe(true);
  });

  it("accepts a step image that has been described", () => {
    const findings = runPreflight(withStepImage("The isolation switch, set to off")).findings;
    expect(findings.some((finding) => finding.id.startsWith("step-image-no-alt"))).toBe(false);
  });

  it("advises against images loaded from another website", () => {
    const external = course({
      sections: [
        {
          id: "s",
          title: "S",
          lessons: [
            lesson("l1", "L", [
              {
                id: "i1",
                type: "image",
                src: "https://example.com/a.png",
                alt: "A chart",
                decorative: false,
                width: "wide",
              },
            ]),
          ],
        },
      ],
    });
    const findings = runPreflight(external).findings;
    expect(findings.some((finding) => finding.id.startsWith("image-external"))).toBe(true);
  });

  it("does not advise against uploaded images", () => {
    const uploaded = course({
      sections: [
        {
          id: "s",
          title: "S",
          lessons: [
            lesson("l1", "L", [
              { id: "i1", type: "image", src: "asset:a", alt: "A chart", decorative: false, width: "wide" },
            ]),
          ],
        },
      ],
    });
    const findings = runPreflight(uploaded).findings;
    expect(findings.some((finding) => finding.id.startsWith("image-external"))).toBe(false);
  });
});
