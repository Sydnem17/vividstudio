import { z } from "zod";
import { Block } from "./blocks";
import { LearningPurpose } from "./purpose";

const id = z.string().min(1);

/**
 * Authoring starts with the performance outcome, not with a slide template.
 * Outcomes are first-class so that every question and decision can be traced
 * back to something the learner must be able to do.
 */
export const Outcome = z.object({
  id,
  /** "By the end of this course the learner can …" */
  statement: z.string(),
  /** The observable evidence that proves it. */
  evidence: z.string().default(""),
});
export type Outcome = z.infer<typeof Outcome>;

export const Lesson = z.object({
  id,
  title: z.string(),
  /** The dominant purpose of this lesson — drives the outline icons and reporting. */
  purpose: LearningPurpose.default("explain"),
  outcomeIds: z.array(z.string()).default([]),
  blocks: z.array(Block).default([]),
  /**
   * Lessons reachable only by a decision's `destination` are excluded from the
   * linear sequence; the Logic Map surfaces them as branch targets.
   */
  branchTargetOnly: z.boolean().default(false),
});
export type Lesson = z.infer<typeof Lesson>;

export const Section = z.object({
  id,
  title: z.string(),
  lessons: z.array(Lesson).default([]),
});
export type Section = z.infer<typeof Section>;

export const Theme = z.object({
  /** Design tokens. Kept small and semantic so output stays consistent. */
  brand: z.string().default("#1f5f5b"),
  brandContrast: z.string().default("#ffffff"),
  accent: z.string().default("#c2571a"),
  ink: z.string().default("#1a1d1c"),
  surface: z.string().default("#ffffff"),
  muted: z.string().default("#f4f6f5"),
  fontHeading: z.string().default("system-ui, sans-serif"),
  fontBody: z.string().default("system-ui, sans-serif"),
  radius: z.number().default(10),
  /** Learner-facing measure control; long lines cost comprehension. */
  contentWidth: z.number().default(720),
});
export type Theme = z.infer<typeof Theme>;

export const Completion = z.object({
  rule: z.enum(["allLessons", "score", "both"]).default("allLessons"),
  /** Percentage 0–100. Written to the manifest as adlcp:masteryscore for SCORM 1.2. */
  masteryScore: z.number().min(0).max(100).default(80),
});

export const Course = z.object({
  id,
  title: z.string(),
  description: z.string().default(""),
  /** Used for the manifest identifier and the package filename. */
  identifier: z.string().default("vivid-course"),
  version: z.string().default("1.0"),
  language: z.string().default("en-AU"),
  outcomes: z.array(Outcome).default([]),
  sections: z.array(Section).default([]),
  theme: Theme.default({}),
  completion: Completion.default({}),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Course = z.infer<typeof Course>;

// ─── Traversal helpers ───────────────────────────────────────────────────────

/** Every lesson in document order, with its section. */
export function allLessons(course: Course): { section: Section; lesson: Lesson }[] {
  return course.sections.flatMap((section) =>
    section.lessons.map((lesson) => ({ section, lesson })),
  );
}

/** The default linear path a learner walks, excluding branch-only destinations. */
export function linearLessons(course: Course): Lesson[] {
  return allLessons(course)
    .map(({ lesson }) => lesson)
    .filter((lesson) => !lesson.branchTargetOnly);
}

export function findLesson(course: Course, lessonId: string): Lesson | undefined {
  return allLessons(course).find(({ lesson }) => lesson.id === lessonId)?.lesson;
}

export function allBlocks(course: Course): { lesson: Lesson; block: Block }[] {
  return allLessons(course).flatMap(({ lesson }) =>
    lesson.blocks.map((block) => ({ lesson, block })),
  );
}

/** Every image source in the course, wherever a block can carry one. */
export function allImageSources(course: Course): string[] {
  const sources: string[] = [];
  for (const { lesson } of allLessons(course)) {
    for (const block of lesson.blocks) {
      if (block.type === "image" && block.src) sources.push(block.src);
      if (block.type === "scenario" && block.image?.src) sources.push(block.image.src);
      if (block.type === "steps") {
        for (const step of block.steps) {
          if (step.image?.src) sources.push(step.image.src);
        }
      }
    }
  }
  return sources;
}

/**
 * Stable ordering for runtime state. Interaction indices are positional, so the
 * suspend_data codec and this list must agree; both derive from document order.
 */
export function interactionIndex(course: Course): { lessonId: string; blockId: string }[] {
  const out: { lessonId: string; blockId: string }[] = [];
  for (const { lesson } of allLessons(course)) {
    for (const block of lesson.blocks) {
      if (block.type === "mcq" || block.type === "scenario") {
        out.push({ lessonId: lesson.id, blockId: block.id });
      }
    }
  }
  return out;
}
