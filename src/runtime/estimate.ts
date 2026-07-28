import type { Course } from "@/schema/course";
import { buildRuntime } from "./model";
import { SCORM12_SUSPEND_LIMIT, encodeWithBudget } from "./suspend";

export interface SuspendEstimate {
  characters: number;
  limit: number;
  degraded: boolean;
  notes: string[];
}

/**
 * Worst case resume payload: every lesson visited, every interaction answered
 * with every option selected. Authors see the headroom in the Publish panel
 * before upload, rather than discovering the ceiling through a learner whose
 * course keeps restarting.
 *
 * Kept free of server-only dependencies so the editor can run it in the browser.
 */
export function estimateSuspend(course: Course): SuspendEstimate {
  const runtime = buildRuntime(course);
  const result = encodeWithBudget(
    {
      fingerprint: runtime.fingerprint,
      cursor: runtime.lessons.length,
      visited: runtime.lessons.map((_, index) => index),
      answers: Object.fromEntries(
        runtime.interactions.map((interaction, index) => [
          index,
          {
            mask: (1 << Math.min(interaction.optionCount, 12)) - 1,
            attempts: interaction.attempts,
            correct: false,
          },
        ]),
      ),
      scores: Object.fromEntries(
        runtime.interactions
          .filter((interaction) => interaction.scoreKey)
          .map((interaction) => [interaction.scoreKey as string, 99]),
      ),
    },
    runtime.suspendBudget,
  );

  return {
    characters: result.data.length,
    limit: SCORM12_SUSPEND_LIMIT,
    degraded: result.degraded,
    notes: result.notes,
  };
}
