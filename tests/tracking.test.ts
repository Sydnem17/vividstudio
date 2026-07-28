import { describe, expect, it } from "vitest";
import { buildRuntime, computeFingerprint, linearLessonIds } from "@/runtime/model";
import { progressOf, scoreOf, statusOf } from "@/runtime/tracking";
import { emptyState, type RuntimeState } from "@/runtime/suspend";
import { course, lesson, mcq, scenario } from "./fixtures";

const twoQuestionCourse = course({
  completion: { rule: "score", masteryScore: 80 },
  sections: [
    {
      id: "s",
      title: "S",
      lessons: [
        lesson("l1", "One", [mcq("q1")]),
        lesson("l2", "Two", [mcq("q2", { points: 3 })]),
      ],
    },
  ],
});

function stateWith(answers: RuntimeState["answers"], visited: number[] = [0, 1]): RuntimeState {
  return { ...emptyState("f"), answers, visited };
}

describe("runtime model", () => {
  it("indexes interactions in document order", () => {
    const runtime = buildRuntime(twoQuestionCourse);
    expect(runtime.interactions.map((i) => i.id)).toEqual(["q1", "q2"]);
  });

  it("records the correct-option bitmask", () => {
    const runtime = buildRuntime(twoQuestionCourse);
    expect(runtime.interactions[0].correctMask).toBe(0b01);
  });

  it("excludes branch-only lessons from the linear path", () => {
    const withBranch = course({
      sections: [
        {
          id: "s",
          title: "S",
          lessons: [lesson("l1", "One"), { ...lesson("l2", "Coaching"), branchTargetOnly: true }],
        },
      ],
    });
    expect(linearLessonIds(buildRuntime(withBranch))).toEqual(["l1"]);
  });

  it("changes fingerprint when the sequence changes, not when prose is edited", () => {
    const before = computeFingerprint(twoQuestionCourse);

    const prosePatched = structuredClone(twoQuestionCourse);
    prosePatched.sections[0].lessons[0].title = "A better title";
    expect(computeFingerprint(prosePatched)).toBe(before);

    const resequenced = structuredClone(twoQuestionCourse);
    resequenced.sections[0].lessons.reverse();
    expect(computeFingerprint(resequenced)).not.toBe(before);
  });
});

describe("scoring", () => {
  const runtime = buildRuntime(twoQuestionCourse);

  it("reports no percentage when nothing is scored", () => {
    const unscored = buildRuntime(
      course({ sections: [{ id: "s", title: "S", lessons: [lesson("l1", "One")] }] }),
    );
    expect(scoreOf(unscored, emptyState("f")).percent).toBeUndefined();
  });

  it("awards full marks for a correct single answer", () => {
    const score = scoreOf(runtime, stateWith({ 0: { mask: 0b01, attempts: 1, correct: true } }));
    expect(score.raw).toBe(1);
    expect(score.max).toBe(4);
    expect(score.percent).toBe(25);
  });

  it("awards nothing for a wrong single answer", () => {
    const score = scoreOf(runtime, stateWith({ 0: { mask: 0b10, attempts: 1, correct: false } }));
    expect(score.raw).toBe(0);
  });

  it("gives partial credit on multiple-answer questions", () => {
    const multiCourse = course({
      sections: [
        {
          id: "s",
          title: "S",
          lessons: [
            lesson("l1", "One", [
              mcq("q", {
                multiple: true,
                points: 4,
                options: [
                  { id: "a", text: "A", correct: true, feedback: "y" },
                  { id: "b", text: "B", correct: true, feedback: "y" },
                  { id: "c", text: "C", correct: false, feedback: "n" },
                  { id: "d", text: "D", correct: false, feedback: "n" },
                ],
              }),
            ]),
          ],
        },
      ],
    });
    const multiRuntime = buildRuntime(multiCourse);
    // Correct mask is 0b0011. Selecting 0b0111 gets one option wrong of four.
    const score = scoreOf(multiRuntime, stateWith({ 0: { mask: 0b0111, attempts: 1, correct: false } }));
    expect(score.raw).toBe(3);
    expect(score.percent).toBe(75);
  });

  it("ignores practice-only questions", () => {
    const practiceCourse = course({
      sections: [
        { id: "s", title: "S", lessons: [lesson("l1", "One", [mcq("q", { practiceOnly: true })])] },
      ],
    });
    expect(scoreOf(buildRuntime(practiceCourse), emptyState("f")).max).toBe(0);
  });
});

describe("completion status", () => {
  it("allLessons: completes once every lesson is visited", () => {
    const runtime = buildRuntime(course({ completion: { rule: "allLessons", masteryScore: 80 } }));
    expect(statusOf(runtime, stateWith({}, [0]))).toBe("incomplete");
    expect(statusOf(runtime, stateWith({}, [0, 1]))).toBe("completed");
  });

  it("score: passes only at or above the pass mark", () => {
    const runtime = buildRuntime(twoQuestionCourse);
    const allCorrect = stateWith({
      0: { mask: 0b01, attempts: 1, correct: true },
      1: { mask: 0b01, attempts: 1, correct: true },
    });
    expect(statusOf(runtime, allCorrect)).toBe("passed");

    const oneWrong = stateWith({
      0: { mask: 0b10, attempts: 1, correct: false },
      1: { mask: 0b01, attempts: 1, correct: true },
    });
    // 3 of 4 = 75%, below the 80% pass mark.
    expect(statusOf(runtime, oneWrong)).toBe("failed");
  });

  it("score: stays incomplete while questions remain unanswered", () => {
    const runtime = buildRuntime(twoQuestionCourse);
    expect(statusOf(runtime, stateWith({ 0: { mask: 0b01, attempts: 1, correct: true } }))).toBe(
      "incomplete",
    );
  });

  it("both: requires every lesson visited and every question answered", () => {
    const runtime = buildRuntime(
      course({
        completion: { rule: "both", masteryScore: 50 },
        sections: twoQuestionCourse.sections,
      }),
    );
    const answered = {
      0: { mask: 0b01, attempts: 1, correct: true },
      1: { mask: 0b01, attempts: 1, correct: true },
    };
    expect(statusOf(runtime, stateWith(answered, [0]))).toBe("incomplete");
    expect(statusOf(runtime, stateWith(answered, [0, 1]))).toBe("passed");
  });
});

describe("progress", () => {
  it("reports visited lessons against the linear path", () => {
    const runtime = buildRuntime(twoQuestionCourse);
    const progress = progressOf(runtime, stateWith({}, [0]));
    expect(progress).toMatchObject({ visitedCount: 1, lessonCount: 2, percentVisited: 50 });
  });

  it("ignores stale visited indices from a longer earlier version", () => {
    const runtime = buildRuntime(twoQuestionCourse);
    expect(progressOf(runtime, stateWith({}, [0, 1, 7])).visitedCount).toBe(2);
  });
});

describe("scenario runtime", () => {
  it("carries score deltas and destinations through to the player", () => {
    const branching = course({
      sections: [{ id: "s", title: "S", lessons: [lesson("l1", "One", [scenario("d")])] }],
    });
    const spec = buildRuntime(branching).interactions[0];
    expect(spec.type).toBe("scenario");
    expect(spec.scoreKey).toBe("safety");
    expect(spec.scoreDeltas).toEqual([1, -1]);
    expect(spec.correctMask).toBe(0b01);
  });
});
