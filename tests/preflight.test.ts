import { describe, expect, it } from "vitest";
import { contrastRatio, parseHex, runPreflight, type Finding } from "@/publish/preflight";
import { course, lesson, mcq, scenario } from "./fixtures";

const ids = (findings: Finding[]) => findings.map((finding) => finding.id);
const has = (findings: Finding[], prefix: string) =>
  findings.some((finding) => finding.id.startsWith(prefix));

describe("contrast maths", () => {
  it("parses 3- and 6-digit hex", () => {
    expect(parseHex("#fff")).toEqual([255, 255, 255]);
    expect(parseHex("1a1d1c")).toEqual([26, 29, 28]);
    expect(parseHex("rebeccapurple")).toBeNull();
  });

  it("matches the known WCAG extremes", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});

describe("accessibility findings", () => {
  it("passes a well-formed course", () => {
    const report = runPreflight(course());
    expect(report.counts.blocker).toBe(0);
  });

  it("blocks an image with no alternative text", () => {
    const report = runPreflight(
      course({
        sections: [
          {
            id: "s",
            title: "S",
            lessons: [
              lesson("l1", "L", [
                { id: "img", type: "image", src: "photo.png", alt: "", decorative: false, width: "wide" },
              ]),
            ],
          },
        ],
      }),
    );
    expect(has(report.findings, "image-no-alt")).toBe(true);
    expect(report.counts.blocker).toBeGreaterThan(0);
  });

  it("accepts an empty alt when the image is marked decorative", () => {
    const report = runPreflight(
      course({
        sections: [
          {
            id: "s",
            title: "S",
            lessons: [
              lesson("l1", "L", [
                { id: "img", type: "image", src: "x.png", alt: "", decorative: true, width: "wide" },
              ]),
            ],
          },
        ],
      }),
    );
    expect(has(report.findings, "image-no-alt")).toBe(false);
  });

  it("flags alt text that only names the format", () => {
    const report = runPreflight(
      course({
        sections: [
          {
            id: "s",
            title: "S",
            lessons: [
              lesson("l1", "L", [
                { id: "img", type: "image", src: "x.png", alt: "Image of", decorative: false, width: "wide" },
              ]),
            ],
          },
        ],
      }),
    );
    expect(has(report.findings, "image-weak-alt")).toBe(true);
  });

  it("flags a failing theme contrast against the AA threshold", () => {
    const report = runPreflight(
      course({
        theme: { ...course().theme, ink: "#9a9a9a", surface: "#ffffff" },
      }),
    );
    expect(has(report.findings, "contrast-")).toBe(true);
  });

  it("flags link text that does not describe its destination", () => {
    const report = runPreflight(
      course({
        sections: [
          {
            id: "s",
            title: "S",
            lessons: [
              lesson("l1", "L", [
                { id: "t", type: "text", text: "See the policy [click here](https://example.com)." },
              ]),
            ],
          },
        ],
      }),
    );
    expect(has(report.findings, "weak-link")).toBe(true);
  });

  it("flags a sub-heading that appears before any main heading", () => {
    const report = runPreflight(
      course({
        sections: [
          {
            id: "s",
            title: "S",
            lessons: [lesson("l1", "L", [{ id: "h", type: "heading", level: 3, text: "Detail" }])],
          },
        ],
      }),
    );
    expect(has(report.findings, "heading-skip")).toBe(true);
  });
});

describe("assessment quality findings", () => {
  it("blocks a question with no correct answer", () => {
    const question = mcq("q", {
      options: [
        { id: "a", text: "One", correct: false, feedback: "No." },
        { id: "b", text: "Two", correct: false, feedback: "No." },
      ],
    });
    const report = runPreflight(
      course({ sections: [{ id: "s", title: "S", lessons: [lesson("l1", "L", [question])] }] }),
    );
    expect(has(report.findings, "mcq-no-correct")).toBe(true);
  });

  it("blocks a single-answer question with two correct options", () => {
    const question = mcq("q", {
      multiple: false,
      options: [
        { id: "a", text: "One", correct: true, feedback: "Yes." },
        { id: "b", text: "Two", correct: true, feedback: "Also yes." },
      ],
    });
    const report = runPreflight(
      course({ sections: [{ id: "s", title: "S", lessons: [lesson("l1", "L", [question])] }] }),
    );
    expect(has(report.findings, "mcq-multi-correct")).toBe(true);
  });

  it("flags feedback that only restates the result", () => {
    const question = mcq("q", {
      options: [
        { id: "a", text: "One", correct: true, feedback: "Correct" },
        { id: "b", text: "Two", correct: false, feedback: "Incorrect." },
      ],
    });
    const report = runPreflight(
      course({ sections: [{ id: "s", title: "S", lessons: [lesson("l1", "L", [question])] }] }),
    );
    expect(has(report.findings, "mcq-generic-feedback")).toBe(true);
  });

  it("flags a correct answer that is far longer than its distractors", () => {
    const question = mcq("q", {
      options: [
        {
          id: "a",
          text: "Eliminate the hazard at its source before anyone is exposed to it at all",
          correct: true,
          feedback: "Yes.",
        },
        { id: "b", text: "Put up a sign", correct: false, feedback: "No." },
        { id: "c", text: "Tell a mate", correct: false, feedback: "No." },
      ],
    });
    const report = runPreflight(
      course({ sections: [{ id: "s", title: "S", lessons: [lesson("l1", "L", [question])] }] }),
    );
    expect(has(report.findings, "mcq-length-tell")).toBe(true);
  });

  it("flags the correct answer always sitting in the same position", () => {
    const lessons = [1, 2, 3, 4].map((n) => lesson(`l${n}`, `L${n}`, [mcq(`q${n}`)]));
    const report = runPreflight(course({ sections: [{ id: "s", title: "S", lessons }] }));
    expect(ids(report.findings)).toContain("answer-position-bias");
  });

  it("flags an outcome nothing assesses", () => {
    const report = runPreflight(
      course({ outcomes: [{ id: "o1", statement: "Isolate a live circuit", evidence: "Observed" }] }),
    );
    expect(has(report.findings, "outcome-unassessed")).toBe(true);
  });

  it("does not flag an outcome a question is mapped to", () => {
    const report = runPreflight(
      course({
        outcomes: [{ id: "o1", statement: "Choose the right control", evidence: "Observed" }],
        sections: [
          { id: "s", title: "S", lessons: [lesson("l1", "L", [mcq("q", { outcomeId: "o1" })])] },
        ],
      }),
    );
    expect(has(report.findings, "outcome-unassessed")).toBe(false);
  });

  it("flags decisions whose choices have no consequence", () => {
    const decision = scenario("d", {
      choices: [
        { id: "a", text: "Act", consequence: "", why: "", scoreDelta: 1, quality: "best", destination: null },
        { id: "b", text: "Wait", consequence: "", why: "", scoreDelta: -1, quality: "poor", destination: null },
      ],
    });
    const report = runPreflight(
      course({ sections: [{ id: "s", title: "S", lessons: [lesson("l1", "L", [decision])] }] }),
    );
    expect(has(report.findings, "scenario-no-consequence")).toBe(true);
  });
});

describe("structure findings", () => {
  it("blocks a branch pointing at a lesson that no longer exists", () => {
    const decision = scenario("d", {
      choices: [
        { id: "a", text: "Go", consequence: "x", why: "y", scoreDelta: 0, quality: "best", destination: "gone" },
        { id: "b", text: "Stay", consequence: "x", why: "y", scoreDelta: 0, quality: "poor", destination: null },
      ],
    });
    const report = runPreflight(
      course({ sections: [{ id: "s", title: "S", lessons: [lesson("l1", "L", [decision])] }] }),
    );
    expect(has(report.findings, "dead-branch")).toBe(true);
  });

  it("flags a branch-only lesson nothing points to", () => {
    const orphan = { ...lesson("l2", "Coaching"), branchTargetOnly: true };
    const report = runPreflight(
      course({ sections: [{ id: "s", title: "S", lessons: [lesson("l1", "L", [mcq("q")]), orphan] }] }),
    );
    expect(has(report.findings, "unreachable")).toBe(true);
  });

  it("does not flag a branch-only lesson a decision points to", () => {
    const decision = scenario("d", {
      choices: [
        { id: "a", text: "Go", consequence: "x", why: "y", scoreDelta: 0, quality: "best", destination: "l2" },
        { id: "b", text: "Stay", consequence: "x", why: "y", scoreDelta: 0, quality: "poor", destination: null },
      ],
    });
    const orphan = { ...lesson("l2", "Coaching", [{ id: "t", type: "text" as const, text: "Here." }]), branchTargetOnly: true };
    const report = runPreflight(
      course({
        sections: [{ id: "s", title: "S", lessons: [lesson("l1", "L", [decision]), orphan] }],
      }),
    );
    expect(has(report.findings, "unreachable")).toBe(false);
  });

  it("blocks an empty course", () => {
    const report = runPreflight(course({ sections: [] }));
    expect(has(report.findings, "empty-course")).toBe(true);
  });
});
