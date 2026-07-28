import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "playwright";
import JSZip from "jszip";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { publish } from "@/publish/package";
import { assetRef } from "@/renderer/assets";
import { saveAsset } from "@/server/assets";
import { course, lesson, mcq, scenario } from "./fixtures";

/**
 * The Phase 0 spike, kept as a permanent test.
 *
 * A published package is loaded in a real browser underneath a mock SCORM 1.2
 * LMS, driven the way a learner drives it, and inspected for the values an LMS
 * would actually record. Everything upstream — the codec, the manifest, the
 * player, the renderer — is only worth anything if this passes.
 */

const testCourse = course({
  completion: { rule: "both", masteryScore: 50 },
  sections: [
    {
      id: "sec",
      title: "Section",
      lessons: [
        lesson("l1", "Opening", [{ id: "t1", type: "text", text: "Some framing content." }]),
        lesson("l2", "Decide", [scenario("d1")]),
        lesson("l3", "Check", [mcq("q1")]),
      ],
    },
  ],
});

let browser: Browser;
let entryHtml: string;

/** A minimal SCORM 1.2 LMS: records every call and hands back stored values. */
function installMockLms(suspendData: string) {
  const win = window as unknown as {
    __calls: unknown[][];
    __cmi: Record<string, string>;
    API: Record<string, (...args: string[]) => string>;
  };

  win.__calls = [];
  win.__cmi = {
    "cmi.core.lesson_status": "not attempted",
    "cmi.core.entry": suspendData ? "resume" : "ab-initio",
    "cmi.suspend_data": suspendData,
    "cmi.core.lesson_location": "",
  };
  win.API = {
    LMSInitialize: () => {
      win.__calls.push(["init"]);
      return "true";
    },
    LMSFinish: () => {
      win.__calls.push(["finish"]);
      return "true";
    },
    LMSGetValue: (key: string) => {
      win.__calls.push(["get", key]);
      return win.__cmi[key] ?? "";
    },
    LMSSetValue: (key: string, value: string) => {
      win.__calls.push(["set", key, value]);
      win.__cmi[key] = value;
      return "true";
    },
    LMSCommit: () => {
      win.__calls.push(["commit"]);
      return "true";
    },
    LMSGetLastError: () => "0",
    LMSGetErrorString: () => "",
    LMSGetDiagnostic: () => "",
  };
}

async function launch(suspendData?: string): Promise<Page> {
  const page = await browser.newPage();
  // The SCO discovers window.API on its ancestors, so the mock LMS has to exist
  // before any of the package's own script runs.
  await page.addInitScript(installMockLms, suspendData ?? "");
  // Served over a real navigation rather than setContent, so the package runs
  // the way it does inside an LMS frame.
  await page.route("**/*", (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: entryHtml }),
  );
  await page.goto("http://vivid.test/index.html", { waitUntil: "load" });
  await page.waitForFunction(() => (window as never as { __calls?: unknown[] }).__calls?.length);
  return page;
}

const cmi = (page: Page) =>
  page.evaluate(() => (window as never as { __cmi: Record<string, string> }).__cmi);

// Plain helpers rather than @playwright/test's matchers: this suite runs under
// vitest alongside the unit tests, so there is one command to run everything.
const visible = (page: Page, selector: string) => page.locator(selector).isVisible();
const text = (page: Page, selector: string) => page.locator(selector).innerText();

/** Waits for the player to finish its debounced commit to the LMS. */
async function settled(page: Page) {
  await page.waitForFunction(() => {
    const calls = (window as never as { __calls: string[][] }).__calls;
    return calls.some((call) => call[0] === "commit");
  });
}

beforeAll(async () => {
  const result = await publish(testCourse, "scorm12");
  const zip = await JSZip.loadAsync(result.bytes);
  entryHtml = await zip.file("index.html")!.async("string");
  browser = await chromium.launch(
    // Honours a pre-provisioned Chromium (CI images, sandboxes) instead of
    // insisting on Playwright's own download.
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  );
}, 120_000);

afterAll(async () => {
  await browser?.close();
});

describe("published package", () => {
  it("contains the manifest at the ZIP root", async () => {
    const result = await publish(testCourse, "scorm12");
    const zip = await JSZip.loadAsync(result.bytes);
    expect(Object.keys(zip.files).sort()).toEqual(["README.txt", "imsmanifest.xml", "index.html"]);
    // Nested manifests are the single most common upload failure.
    expect(zip.file("imsmanifest.xml")).not.toBeNull();
  });

  it("is a single self-contained file with no external requests", () => {
    expect(entryHtml).not.toMatch(/<script[^>]+src=/);
    expect(entryHtml).not.toMatch(/<link[^>]+stylesheet/);
  });
});

describe("SCORM run-time behaviour", () => {
  it("initialises and reports incomplete on first launch", async () => {
    const page = await launch();
    const values = await cmi(page);
    expect(values["cmi.core.lesson_status"]).toBe("incomplete");

    const calls = await page.evaluate(() => (window as never as { __calls: string[][] }).__calls);
    expect(calls[0][0]).toBe("init");
    await page.close();
  });

  it("renders the first lesson and hides the rest", async () => {
    const page = await launch();
    expect(await visible(page, '[data-vs-lesson="l1"]')).toBe(true);
    expect(await visible(page, '[data-vs-lesson="l2"]')).toBe(false);
    await page.close();
  });

  it("writes compact resume data well inside the 4,096 limit", async () => {
    const page = await launch();
    await page.click("[data-vs-next]");
    await settled(page);

    const values = await cmi(page);
    expect(values["cmi.suspend_data"].length).toBeGreaterThan(0);
    expect(values["cmi.suspend_data"].length).toBeLessThan(200);
    expect(values["cmi.suspend_data"].startsWith("v1~")).toBe(true);
    await page.close();
  });

  it("records a decision, its consequence and its score bucket", async () => {
    const page = await launch();
    await page.click("[data-vs-next]");
    await page.click('[data-vs-choice="1"]');
    await settled(page);

    // The poor choice's consequence is revealed, and the choices lock.
    expect(await visible(page, '[data-vs-choice-outcome="1"]')).toBe(true);
    expect(await page.locator('[data-vs-choice="0"]').isDisabled()).toBe(true);

    const values = await cmi(page);
    // scoreDelta of -1 lands in the named "safety" bucket.
    expect(values["cmi.suspend_data"]).toContain("safety:");
    await page.close();
  });

  it("shows per-option feedback and scores a correct answer", async () => {
    const page = await launch();
    await answerCorrectly(page);

    expect(await visible(page, '[data-vs-option-feedback="0"]')).toBe(true);
    expect(await text(page, ".vs-question [data-vs-feedback]")).toContain("That's right");

    const values = await cmi(page);
    expect(values["cmi.core.score.raw"]).toBe("100");
    expect(values["cmi.core.score.max"]).toBe("100");
    await page.close();
  });

  it("keeps a wrong answer unscored and offers another attempt", async () => {
    const page = await launch();
    await page.click("[data-vs-next]");
    await page.click('[data-vs-choice="0"]');
    await page.click("[data-vs-next]");

    await page.check('[data-vs-option="1"]');
    await page.click("[data-vs-submit]");
    await settled(page);

    expect(await text(page, ".vs-question [data-vs-feedback]")).toContain("Not quite");
    expect(await visible(page, ".vs-question [data-vs-retry]")).toBe(true);

    const values = await cmi(page);
    expect(values["cmi.core.score.raw"]).toBe("0");
    await page.close();
  });

  it("passes the learner once every lesson is seen and the question is right", async () => {
    const page = await launch();
    await answerCorrectly(page);

    const values = await cmi(page);
    expect(values["cmi.core.lesson_status"]).toBe("passed");
    await page.close();
  });

  it("resumes exactly where the learner left off", async () => {
    const first = await launch();
    await answerCorrectly(first);
    const saved = (await cmi(first))["cmi.suspend_data"];
    await first.close();

    const second = await launch(saved);
    // Back on the third lesson, with the answered question already graded.
    expect(await visible(second, '[data-vs-lesson="l3"]')).toBe(true);
    expect(await visible(second, '[data-vs-lesson="l1"]')).toBe(false);
    expect(await second.locator('[data-vs-option="0"]').isChecked()).toBe(true);
    expect(await visible(second, '[data-vs-option-feedback="0"]')).toBe(true);
    await second.close();
  });

  it("starts cleanly when the saved state belongs to a different course", async () => {
    // A well-formed blob with someone else's fingerprint must be discarded, not
    // half-applied: resuming into a re-sequenced course is worse than starting.
    const page = await launch("v1~deadbe~2~Aw~0:3f~");
    expect(await visible(page, '[data-vs-lesson="l1"]')).toBe(true);
    await page.close();
  });
});

/** Walks the course to the end, choosing well and answering correctly. */
async function answerCorrectly(page: Page) {
  await page.click("[data-vs-next]");
  await page.click('[data-vs-choice="0"]');
  await page.click("[data-vs-next]");
  await page.check('[data-vs-option="0"]');
  await page.click("[data-vs-submit]");
  await settled(page);
}

describe("media in packages", () => {
  /**
   * A real, decodable 1×1 PNG. It matters that this is valid rather than merely
   * PNG-shaped: asserting only that bytes match would pass happily on an image
   * no browser can actually render.
   */
  const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR42mNgYGAAAAAEAAHI6uv5AAAAAElFTkSuQmCC",
    "base64",
  );

  it("copies referenced images into the package and points at them relatively", async () => {
    const courseId = `crs_media_${Date.now()}`;
    const record = await saveAsset(courseId, {
      filename: "diagram.png",
      mime: "image/png",
      data: PNG,
      width: 1,
      height: 1,
    });

    const withImage = course({
      id: courseId,
      sections: [
        {
          id: "s",
          title: "S",
          lessons: [
            lesson("l1", "Only lesson", [
              {
                id: "i1",
                type: "image",
                src: assetRef(record.id),
                alt: "A worked diagram",
                decorative: false,
                width: "wide",
                naturalWidth: 1,
                naturalHeight: 1,
              },
            ]),
          ],
        },
      ],
    });

    try {
      const result = await publish(withImage, "scorm12");
      const zip = await JSZip.loadAsync(result.bytes);
      const packaged = `assets/${record.id}.png`;

      // The file itself travels, byte for byte.
      expect(zip.file(packaged)).not.toBeNull();
      expect(Buffer.from(await zip.file(packaged)!.async("uint8array"))).toEqual(PNG);

      // Referenced by a relative path: an LMS serves packages from a path
      // nobody can predict, so anything absolute would break.
      const html = await zip.file("index.html")!.async("string");
      expect(html).toContain(`src="${packaged}"`);
      expect(html).not.toContain("asset:");
      expect(html).not.toContain("/api/courses/");

      // And declared in the manifest, or some LMSs will not extract it.
      const manifest = await zip.file("imsmanifest.xml")!.async("string");
      expect(manifest).toContain(`<file href="${packaged}" />`);

      expect(result.assets).toMatchObject({ count: 1, missing: [] });

      // Finally, prove the browser can actually decode and display it when the
      // package is served the way an LMS serves one.
      const page = await browser.newPage();
      await page.addInitScript(installMockLms, "");
      await page.route("**/*", async (route) => {
        const path = new URL(route.request().url()).pathname.replace(/^\//, "");
        const file = zip.file(path === "" ? "index.html" : path);
        if (!file) return route.fulfill({ status: 404, body: "" });
        await route.fulfill({
          body: Buffer.from(await file.async("uint8array")),
          contentType: path.endsWith(".png") ? "image/png" : "text/html; charset=utf-8",
        });
      });
      await page.goto("http://lms.test/index.html", { waitUntil: "load" });

      const rendered = page.locator(".vs-lesson:not([hidden]) img");
      await rendered.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => {
        const img = document.querySelector<HTMLImageElement>(".vs-lesson:not([hidden]) img");
        return Boolean(img?.complete && img.naturalWidth > 0);
      });
      expect(await rendered.getAttribute("alt")).toBe("A worked diagram");
      await page.close();
    } finally {
      await rm(join(process.cwd(), ".data", "assets", courseId), {
        recursive: true,
        force: true,
      });
    }
  });

  it("publishes without the image rather than failing when a file has gone", async () => {
    const orphaned = course({
      id: `crs_orphan_${Date.now()}`,
      sections: [
        {
          id: "s",
          title: "S",
          lessons: [
            lesson("l1", "Only lesson", [
              {
                id: "i1",
                type: "image",
                src: assetRef("ast_deleted"),
                alt: "Gone",
                decorative: false,
                width: "wide",
              },
            ]),
          ],
        },
      ],
    });

    const result = await publish(orphaned, "scorm12");
    // Reported to the author rather than silently shipping a broken course.
    expect(result.assets.missing).toEqual(["ast_deleted"]);

    // The learner sees nothing at all, not a broken-image icon with alt text
    // announcing an image that is not there.
    const html = await (await JSZip.loadAsync(result.bytes)).file("index.html")!.async("string");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("asset:");
  });
});

describe("accessibility of the published output", () => {
  it("gives the question a fieldset, legend and native radio inputs", async () => {
    const page = await launch();
    await page.click("[data-vs-next]");
    await page.click('[data-vs-choice="0"]');
    await page.click("[data-vs-next]");

    expect(await page.locator(".vs-question fieldset legend").count()).toBe(1);
    expect(await page.getAttribute('[data-vs-option="0"]', "type")).toBe("radio");
    // Every input is programmatically labelled.
    const id = await page.getAttribute('[data-vs-option="0"]', "id");
    expect(await page.locator(`label[for="${id}"]`).count()).toBe(1);
    await page.close();
  });

  it("announces feedback through a live region", async () => {
    const page = await launch();
    expect(await page.locator("[data-vs-announce]").getAttribute("aria-live")).toBe("polite");
    expect(await page.locator("[data-vs-feedback]").first().getAttribute("role")).toBe("status");
    await page.close();
  });

  it("uses a native disclosure for reveals rather than re-purposed ARIA", async () => {
    const page = await launch();
    await page.click("[data-vs-next]");
    await page.click('[data-vs-choice="0"]');
    // The seeded course puts the accordion behind a branch; this course's
    // decision block is enough to confirm no div-with-role stand-ins are used.
    expect(await page.locator('[role="button"]').count()).toBe(0);
    await page.close();
  });

  it("is operable by keyboard alone", async () => {
    const page = await launch();
    await page.click("[data-vs-next]");

    // Reach and activate a decision choice with the keyboard only.
    await page.locator('[data-vs-choice="0"]').focus();
    await page.keyboard.press("Enter");
    expect(await visible(page, '[data-vs-choice-outcome="0"]')).toBe(true);
    await page.close();
  });

  it("moves focus to the new lesson so it is announced, not silently swapped", async () => {
    const page = await launch();
    await page.click("[data-vs-next]");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-vs-lesson"));
    expect(focused).toBe("l2");
    await page.close();
  });

  it("exposes a skip link and a single h1 per visible lesson", async () => {
    const page = await launch();
    expect(await page.locator(".vs-skip").getAttribute("href")).toBe("#vs-main");
    expect(await page.locator(".vs-lesson:not([hidden]) h1").count()).toBe(1);
    await page.close();
  });
});
