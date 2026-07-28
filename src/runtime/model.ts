/**
 * The runtime model is the small, flat projection of a course that the player
 * needs in order to score, branch and resume. Prose and layout are already
 * baked into the published HTML, so none of it is repeated here — this keeps
 * the payload small and the state indices stable.
 */
import type { Course } from "@/schema/course";
import { allLessons } from "@/schema/course";
import { fingerprintOf } from "./suspend";

export interface RuntimeInteraction {
  id: string;
  lessonId: string;
  type: "mcq" | "scenario";
  /** Bitmask of correct options (mcq) or best-quality choices (scenario). */
  correctMask: number;
  optionCount: number;
  multiple: boolean;
  attempts: number;
  /** Contributes to the reported score. */
  scored: boolean;
  points: number;
  feedbackTiming: "immediate" | "onSubmit";
  allowRetry: boolean;
  scoreKey?: string;
  /** Scenario only: per-choice score contribution and branch destination. */
  scoreDeltas?: number[];
  destinations?: (string | null)[];
}

export interface RuntimeLesson {
  id: string;
  title: string;
  branchTargetOnly: boolean;
}

export interface CourseRuntime {
  fingerprint: string;
  title: string;
  language: string;
  lessons: RuntimeLesson[];
  interactions: RuntimeInteraction[];
  completion: { rule: "allLessons" | "score" | "both"; masteryScore: number };
  /** Character budget the player must respect when writing suspend_data. */
  suspendBudget: number;
}

export function buildRuntime(course: Course, suspendBudget = 3800): CourseRuntime {
  const lessons: RuntimeLesson[] = [];
  const interactions: RuntimeInteraction[] = [];

  for (const { lesson } of allLessons(course)) {
    lessons.push({
      id: lesson.id,
      title: lesson.title,
      branchTargetOnly: lesson.branchTargetOnly,
    });

    for (const block of lesson.blocks) {
      if (block.type === "mcq") {
        interactions.push({
          id: block.id,
          lessonId: lesson.id,
          type: "mcq",
          correctMask: block.options.reduce(
            (mask, option, index) => (option.correct ? mask | (1 << index) : mask),
            0,
          ),
          optionCount: block.options.length,
          multiple: block.multiple,
          attempts: block.attempts,
          scored: !block.practiceOnly,
          points: block.points,
          feedbackTiming: block.feedbackTiming,
          allowRetry: block.attempts > 1,
        });
      } else if (block.type === "scenario") {
        interactions.push({
          id: block.id,
          lessonId: lesson.id,
          type: "scenario",
          correctMask: block.choices.reduce(
            (mask, choice, index) => (choice.quality === "best" ? mask | (1 << index) : mask),
            0,
          ),
          optionCount: block.choices.length,
          multiple: false,
          attempts: block.allowRetry ? 2 : 1,
          scored: block.scoreKey !== "",
          points: 0,
          feedbackTiming: "immediate",
          allowRetry: block.allowRetry,
          scoreKey: block.scoreKey || undefined,
          scoreDeltas: block.choices.map((choice) => choice.scoreDelta),
          destinations: block.choices.map((choice) => choice.destination),
        });
      }
    }
  }

  return {
    fingerprint: computeFingerprint(course),
    title: course.title,
    language: course.language,
    lessons,
    interactions,
    completion: course.completion,
    suspendBudget,
  };
}

/**
 * Changes that would invalidate saved resume state — the sequence of lessons
 * and the identity/shape of each interaction. Editing prose does not reset a
 * learner's progress; re-sequencing the course does.
 */
export function computeFingerprint(course: Course): string {
  const parts: string[] = [];
  for (const { lesson } of allLessons(course)) {
    parts.push(lesson.id);
    for (const block of lesson.blocks) {
      if (block.type === "mcq") parts.push(`${block.id}:${block.options.length}`);
      if (block.type === "scenario") parts.push(`${block.id}:${block.choices.length}`);
    }
  }
  return fingerprintOf(parts);
}

/** Linear lesson ids, i.e. the indices the cursor and visited bitfield refer to. */
export function linearLessonIds(runtime: CourseRuntime): string[] {
  return runtime.lessons.filter((lesson) => !lesson.branchTargetOnly).map((lesson) => lesson.id);
}
