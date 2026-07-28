/**
 * Turns learner state into the values an LMS actually reads: a status, a score,
 * a location and a resume blob. Kept pure so it can be unit-tested away from
 * the DOM and reused by the authoring-side test harness.
 */
import type { CourseRuntime } from "./model";
import { linearLessonIds } from "./model";
import type { RuntimeState } from "./suspend";

export type LessonStatus = "passed" | "failed" | "completed" | "incomplete" | "browsed";

export interface Progress {
  visitedCount: number;
  lessonCount: number;
  /** 0–100, over the linear path only. */
  percentVisited: number;
  answered: number;
  answerable: number;
}

export interface Score {
  raw: number;
  max: number;
  /** 0–100, rounded. Undefined when the course carries no scored interactions. */
  percent: number | undefined;
}

export function progressOf(runtime: CourseRuntime, state: RuntimeState): Progress {
  const linear = linearLessonIds(runtime);
  const visited = new Set(state.visited.filter((index) => index < linear.length));
  const answerable = runtime.interactions.filter((interaction) => interaction.scored).length;
  const answered = Object.keys(state.answers).length;
  return {
    visitedCount: visited.size,
    lessonCount: linear.length,
    percentVisited: linear.length === 0 ? 100 : Math.round((visited.size / linear.length) * 100),
    answered,
    answerable,
  };
}

export function scoreOf(runtime: CourseRuntime, state: RuntimeState): Score {
  let raw = 0;
  let max = 0;

  runtime.interactions.forEach((interaction, index) => {
    if (!interaction.scored || interaction.type !== "mcq") return;
    max += interaction.points;
    const answer = state.answers[index];
    if (!answer) return;

    if (interaction.multiple) {
      // Partial credit: proportion of options classified correctly, floored at zero.
      const all = (1 << interaction.optionCount) - 1;
      const wrong = countBits((answer.mask ^ interaction.correctMask) & all);
      const share = Math.max(0, 1 - wrong / interaction.optionCount);
      raw += interaction.points * share;
    } else if (answer.mask === interaction.correctMask) {
      raw += interaction.points;
    }
  });

  return {
    raw: round2(raw),
    max: round2(max),
    percent: max === 0 ? undefined : Math.round((raw / max) * 100),
  };
}

/** Named score buckets (e.g. an accumulated risk score) for scenario feedback. */
export function bucketsOf(state: RuntimeState): Record<string, number> {
  return { ...state.scores };
}

export function statusOf(runtime: CourseRuntime, state: RuntimeState): LessonStatus {
  const progress = progressOf(runtime, state);
  const score = scoreOf(runtime, state);
  const allVisited = progress.visitedCount >= progress.lessonCount;
  const { rule, masteryScore } = runtime.completion;

  const scoreDecided = score.percent !== undefined;
  const passed = scoreDecided && score.percent! >= masteryScore;
  const allAnswered = progress.answered >= progress.answerable;

  switch (rule) {
    case "allLessons":
      return allVisited ? "completed" : "incomplete";
    case "score":
      if (!scoreDecided) return allVisited ? "completed" : "incomplete";
      if (!allAnswered) return "incomplete";
      return passed ? "passed" : "failed";
    case "both":
      if (!allVisited || !allAnswered) return "incomplete";
      if (!scoreDecided) return "completed";
      return passed ? "passed" : "failed";
  }
}

function countBits(value: number): number {
  let count = 0;
  let remaining = value;
  while (remaining) {
    count += remaining & 1;
    remaining >>>= 1;
  }
  return count;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
