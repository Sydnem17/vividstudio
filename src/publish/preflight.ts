import type { Block } from "@/schema/blocks";
import type { Course, Lesson } from "@/schema/course";
import { allLessons } from "@/schema/course";
import { toPlainText } from "@/renderer/text";

/**
 * Preflight runs before publication and inside the editor.
 *
 * It covers two things most tools separate: whether the output is accessible
 * (WCAG 2.2 AA), and whether the *instruction* holds up — questions that give
 * themselves away, feedback that teaches nothing, branches that go nowhere.
 * Every finding carries a repair, because ATAG Part B asks a tool to help fix
 * problems, not merely to name them.
 */

export type Severity = "blocker" | "warning" | "advice";
export type Category = "accessibility" | "assessment" | "structure" | "clarity";

export interface Finding {
  id: string;
  severity: Severity;
  category: Category;
  message: string;
  repair: string;
  lessonId?: string;
  blockId?: string;
}

export interface PreflightReport {
  findings: Finding[];
  counts: Record<Severity, number>;
  /** Blockers do not stop publication; they are called out loudly instead. */
  publishable: boolean;
}

const GENERIC_FEEDBACK = /^(correct|incorrect|right|wrong|yes|no|true|false|well done|try again)[.!]?$/i;
const WEAK_LINK_TEXT = /^(click here|here|read more|more|link|this)$/i;
const ALT_NOISE = /^(image|photo|picture|graphic|screenshot)( of)?[:\s-]*$/i;

export function runPreflight(course: Course): PreflightReport {
  const findings: Finding[] = [];
  const lessons = allLessons(course).map(({ lesson }) => lesson);
  const lessonIds = new Set(lessons.map((lesson) => lesson.id));

  checkTheme(course, findings);
  checkOutcomes(course, findings);
  checkStructure(course, lessons, lessonIds, findings);

  for (const lesson of lessons) {
    checkHeadingOrder(lesson, findings);
    for (const block of lesson.blocks) {
      checkBlock(course, lesson, block, findings);
    }
  }

  checkQuestionPatterns(course, findings);

  const counts: Record<Severity, number> = { blocker: 0, warning: 0, advice: 0 };
  for (const finding of findings) counts[finding.severity] += 1;

  return { findings, counts, publishable: true };
}

// ─── Theme and contrast ──────────────────────────────────────────────────────

function checkTheme(course: Course, findings: Finding[]) {
  const { theme } = course;

  const pairs: { name: string; a: string; b: string; minimum: number; note: string }[] = [
    { name: "Body text on the page", a: theme.ink, b: theme.surface, minimum: 4.5, note: "body text" },
    {
      name: "Button label on the brand colour",
      a: theme.brandContrast,
      b: theme.brand,
      minimum: 4.5,
      note: "button labels",
    },
    { name: "Body text on muted panels", a: theme.ink, b: theme.muted, minimum: 4.5, note: "panels" },
  ];

  for (const pair of pairs) {
    const ratio = contrastRatio(pair.a, pair.b);
    if (ratio === null) continue;
    if (ratio < pair.minimum) {
      findings.push({
        id: `contrast-${pair.note}`,
        severity: "blocker",
        category: "accessibility",
        message: `${pair.name} has a contrast ratio of ${ratio.toFixed(2)}:1. WCAG 2.2 AA requires at least ${pair.minimum}:1.`,
        repair: `Darken or lighten one of the two colours in Theme until the ratio reaches ${pair.minimum}:1.`,
      });
    }
  }

  if (theme.contentWidth > 900) {
    findings.push({
      id: "measure-too-wide",
      severity: "advice",
      category: "clarity",
      message: `Text lines can run to ${theme.contentWidth}px, which is longer than most people read comfortably.`,
      repair: "Reduce the content width in Theme to around 700–800px.",
    });
  }
}

// ─── Outcomes and alignment ──────────────────────────────────────────────────

function checkOutcomes(course: Course, findings: Finding[]) {
  if (course.outcomes.length === 0) {
    findings.push({
      id: "no-outcomes",
      severity: "warning",
      category: "assessment",
      message: "This course has no learning outcomes, so nothing can be checked for alignment.",
      repair: "Add at least one outcome describing what the learner must be able to do.",
    });
    return;
  }

  const assessed = new Set<string>();
  for (const { lesson } of allLessons(course)) {
    for (const block of lesson.blocks) {
      if ((block.type === "mcq" || block.type === "scenario") && block.outcomeId) {
        assessed.add(block.outcomeId);
      }
    }
  }

  for (const outcome of course.outcomes) {
    if (!assessed.has(outcome.id)) {
      findings.push({
        id: `outcome-unassessed-${outcome.id}`,
        severity: "warning",
        category: "assessment",
        message: `Nothing checks the outcome "${truncate(outcome.statement)}". The learner is told about it but never asked to demonstrate it.`,
        repair: "Add a question or decision and map it to this outcome, or remove the outcome.",
      });
    }
    if (!outcome.evidence.trim()) {
      findings.push({
        id: `outcome-no-evidence-${outcome.id}`,
        severity: "advice",
        category: "assessment",
        message: `The outcome "${truncate(outcome.statement)}" does not say what evidence would prove it.`,
        repair: "Describe what the learner would do, produce or decide to show they can do this.",
      });
    }
  }
}

// ─── Structure and branching ─────────────────────────────────────────────────

function checkStructure(
  course: Course,
  lessons: Lesson[],
  lessonIds: Set<string>,
  findings: Finding[],
) {
  if (lessons.length === 0) {
    findings.push({
      id: "empty-course",
      severity: "blocker",
      category: "structure",
      message: "This course has no lessons.",
      repair: "Add a section and at least one lesson before publishing.",
    });
    return;
  }

  const reachable = new Set(lessons.filter((lesson) => !lesson.branchTargetOnly).map((l) => l.id));

  for (const lesson of lessons) {
    if (lesson.blocks.length === 0) {
      findings.push({
        id: `empty-lesson-${lesson.id}`,
        severity: "warning",
        category: "structure",
        message: `"${lesson.title}" is empty.`,
        repair: "Add content, or remove the lesson from the outline.",
        lessonId: lesson.id,
      });
    }

    for (const block of lesson.blocks) {
      if (block.type !== "scenario") continue;
      for (const choice of block.choices) {
        if (!choice.destination) continue;
        if (!lessonIds.has(choice.destination)) {
          findings.push({
            id: `dead-branch-${block.id}-${choice.id}`,
            severity: "blocker",
            category: "structure",
            message: `A choice in "${lesson.title}" points to a lesson that no longer exists.`,
            repair: "Pick an existing destination in the decision's settings, or clear it to continue in sequence.",
            lessonId: lesson.id,
            blockId: block.id,
          });
        } else {
          reachable.add(choice.destination);
        }
      }
    }
  }

  for (const lesson of lessons) {
    if (!reachable.has(lesson.id)) {
      findings.push({
        id: `unreachable-${lesson.id}`,
        severity: "warning",
        category: "structure",
        message: `"${lesson.title}" cannot be reached: it is marked as a branch destination but nothing branches to it.`,
        repair: "Point a decision at this lesson, or untick 'branch destination only' so it sits in the main sequence.",
        lessonId: lesson.id,
      });
    }
  }
}

function checkHeadingOrder(lesson: Lesson, findings: Finding[]) {
  // The lesson title is the h1, so the first heading in a lesson must be an h2.
  let seenH2 = false;
  for (const block of lesson.blocks) {
    if (block.type !== "heading") continue;
    if (block.level === 3 && !seenH2) {
      findings.push({
        id: `heading-skip-${block.id}`,
        severity: "warning",
        category: "accessibility",
        message: `"${lesson.title}" jumps to a sub-heading before any main heading, which breaks the structure screen-reader users navigate by.`,
        repair: "Make this a main heading, or add a main heading above it.",
        lessonId: lesson.id,
        blockId: block.id,
      });
    }
    if (block.level === 2) seenH2 = true;
  }
}

// ─── Blocks ──────────────────────────────────────────────────────────────────

function checkBlock(course: Course, lesson: Lesson, block: Block, findings: Finding[]) {
  const at = { lessonId: lesson.id, blockId: block.id };

  switch (block.type) {
    case "image": {
      if (!block.src) {
        findings.push({
          id: `image-empty-${block.id}`,
          severity: "warning",
          category: "structure",
          message: `An image in "${lesson.title}" has no file attached.`,
          repair: "Choose an image, or delete the block.",
          ...at,
        });
        break;
      }
      if (!block.decorative && !block.alt.trim()) {
        findings.push({
          id: `image-no-alt-${block.id}`,
          severity: "blocker",
          category: "accessibility",
          message: `An image in "${lesson.title}" has no alternative text.`,
          repair:
            "Describe what the image tells the learner. If it adds nothing, mark it decorative instead.",
          ...at,
        });
      }
      if (isExternal(block.src)) {
        findings.push({
          id: `image-external-${block.id}`,
          severity: "advice",
          category: "structure",
          message: `An image in "${lesson.title}" is loaded from another website.`,
          repair:
            "Upload the image instead. External images break offline, and some LMSs block them.",
          ...at,
        });
      }
      if (!block.decorative && ALT_NOISE.test(block.alt.trim())) {
        findings.push({
          id: `image-weak-alt-${block.id}`,
          severity: "warning",
          category: "accessibility",
          message: `The alternative text "${block.alt}" describes the format, not the content.`,
          repair: "Say what the image shows and why it is here. Screen readers already announce it is an image.",
          ...at,
        });
      }
      break;
    }

    case "text": {
      for (const match of block.text.matchAll(/\[([^\]]+)\]\([^)\s]+\)/g)) {
        if (WEAK_LINK_TEXT.test(match[1].trim())) {
          findings.push({
            id: `weak-link-${block.id}-${match[1]}`,
            severity: "warning",
            category: "accessibility",
            message: `The link text "${match[1]}" does not say where it goes.`,
            repair: "Rewrite the link text to describe the destination, e.g. 'the safe work procedure'.",
            ...at,
          });
        }
      }
      break;
    }

    case "mcq": {
      const correct = block.options.filter((option) => option.correct);
      if (correct.length === 0) {
        findings.push({
          id: `mcq-no-correct-${block.id}`,
          severity: "blocker",
          category: "assessment",
          message: `A question in "${lesson.title}" has no correct answer marked.`,
          repair: "Mark at least one option as correct.",
          ...at,
        });
      }
      if (!block.multiple && correct.length > 1) {
        findings.push({
          id: `mcq-multi-correct-${block.id}`,
          severity: "blocker",
          category: "assessment",
          message: `A single-answer question in "${lesson.title}" has ${correct.length} correct options, so the learner cannot answer it correctly.`,
          repair: "Allow multiple answers, or mark only one option as correct.",
          ...at,
        });
      }
      if (block.options.some((option) => !option.text.trim())) {
        findings.push({
          id: `mcq-empty-option-${block.id}`,
          severity: "blocker",
          category: "assessment",
          message: `A question in "${lesson.title}" has an empty option.`,
          repair: "Write the option, or remove it.",
          ...at,
        });
      }
      const missingFeedback = block.options.filter((option) => !option.feedback.trim());
      if (missingFeedback.length > 0) {
        findings.push({
          id: `mcq-no-feedback-${block.id}`,
          severity: "warning",
          category: "assessment",
          message: `${missingFeedback.length} of ${block.options.length} options in "${lesson.title}" have no feedback.`,
          repair: "Explain why each option is right or wrong. A learner who guesses correctly learns nothing from silence.",
          ...at,
        });
      }
      for (const option of block.options) {
        if (option.feedback.trim() && GENERIC_FEEDBACK.test(toPlainText(option.feedback))) {
          findings.push({
            id: `mcq-generic-feedback-${block.id}-${option.id}`,
            severity: "advice",
            category: "assessment",
            message: `Feedback of "${toPlainText(option.feedback)}" only restates the result.`,
            repair: "Say what makes it right or wrong, and what to do instead.",
            ...at,
          });
        }
      }
      if (course.outcomes.length > 0 && !block.outcomeId && !block.practiceOnly) {
        findings.push({
          id: `mcq-no-outcome-${block.id}`,
          severity: "advice",
          category: "assessment",
          message: `A scored question in "${lesson.title}" is not mapped to a learning outcome.`,
          repair: "Map it to the outcome it provides evidence for, or mark it as practice only.",
          ...at,
        });
      }
      // A correct answer that is markedly longer than its distractors is a
      // classic giveaway: test-wise learners pick it without knowing the content.
      const correctLength = average(correct.map((option) => option.text.length));
      const distractorLength = average(
        block.options.filter((option) => !option.correct).map((option) => option.text.length),
      );
      if (correctLength > 0 && distractorLength > 0 && correctLength > distractorLength * 1.8) {
        findings.push({
          id: `mcq-length-tell-${block.id}`,
          severity: "advice",
          category: "assessment",
          message: `The correct answer in "${lesson.title}" is much longer than the other options, which gives it away.`,
          repair: "Even up the option lengths, or move the detail into the feedback.",
          ...at,
        });
      }
      break;
    }

    case "steps": {
      for (const [index, step] of block.steps.entries()) {
        if (step.image?.src && !step.image.alt.trim()) {
          findings.push({
            id: `step-image-no-alt-${block.id}-${step.id}`,
            severity: "blocker",
            category: "accessibility",
            message: `The image on step ${index + 1} in "${lesson.title}" has no alternative text.`,
            repair: "Describe what the image shows. Images inside a process always carry meaning.",
            ...at,
          });
        }
      }
      break;
    }

    case "scenario": {
      if (block.image?.src && !block.image.alt.trim()) {
        findings.push({
          id: `scenario-image-no-alt-${block.id}`,
          severity: "blocker",
          category: "accessibility",
          message: `The image on a decision in "${lesson.title}" has no alternative text.`,
          repair:
            "Describe what the image shows. If the learner is judging a situation, they all need to see it.",
          ...at,
        });
      }
      if (!toPlainText(block.situation)) {
        findings.push({
          id: `scenario-no-situation-${block.id}`,
          severity: "warning",
          category: "assessment",
          message: `A decision in "${lesson.title}" has no situation, so the learner has nothing to judge.`,
          repair: "Describe the situation the learner is standing in when they must decide.",
          ...at,
        });
      }
      const missingConsequence = block.choices.filter((choice) => !toPlainText(choice.consequence));
      if (missingConsequence.length > 0) {
        findings.push({
          id: `scenario-no-consequence-${block.id}`,
          severity: "warning",
          category: "assessment",
          message: `${missingConsequence.length} choice(s) in "${lesson.title}" show no consequence.`,
          repair: "Describe what actually happens next. Consequences are what make a decision worth practising.",
          ...at,
        });
      }
      if (!block.choices.some((choice) => choice.quality === "best")) {
        findings.push({
          id: `scenario-no-best-${block.id}`,
          severity: "advice",
          category: "assessment",
          message: `No choice in "${lesson.title}" is marked as the best course of action.`,
          repair: "Mark the strongest option so the decision can be scored and reported.",
          ...at,
        });
      }
      if (block.choices.some((choice) => !choice.text.trim())) {
        findings.push({
          id: `scenario-empty-choice-${block.id}`,
          severity: "blocker",
          category: "assessment",
          message: `A decision in "${lesson.title}" has an empty choice.`,
          repair: "Write the choice, or remove it.",
          ...at,
        });
      }
      break;
    }

    case "flipCard": {
      if (!toPlainText(block.back)) {
        findings.push({
          id: `flip-empty-back-${block.id}`,
          severity: "warning",
          category: "structure",
          message: `A flip card in "${lesson.title}" has nothing on the back.`,
          repair: "Add the answer or explanation the learner reveals.",
          ...at,
        });
      }
      break;
    }

    default:
      break;
  }
}

/**
 * Position bias across the whole course: if the correct answer is always in the
 * same slot, learners pass by pattern-matching rather than by knowing.
 */
function checkQuestionPatterns(course: Course, findings: Finding[]) {
  const positions: number[] = [];
  for (const { lesson } of allLessons(course)) {
    for (const block of lesson.blocks) {
      if (block.type !== "mcq" || block.multiple) continue;
      const index = block.options.findIndex((option) => option.correct);
      if (index >= 0) positions.push(index);
    }
  }

  if (positions.length >= 4 && new Set(positions).size === 1) {
    findings.push({
      id: "answer-position-bias",
      severity: "warning",
      category: "assessment",
      message: `All ${positions.length} single-answer questions have the correct answer in the same position.`,
      repair: "Move some correct answers, or turn on shuffle for these questions.",
    });
  }
}

// ─── Contrast maths ──────────────────────────────────────────────────────────

/** WCAG relative-luminance contrast ratio. Returns null for unparseable colours. */
export function contrastRatio(a: string, b: string): number | null {
  const first = luminance(a);
  const second = luminance(b);
  if (first === null || second === null) return null;
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(color: string): number | null {
  const rgb = parseHex(color);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function parseHex(color: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return null;
  let hex = match[1];
  if (hex.length === 3) hex = hex.split("").map((char) => char + char).join("");
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

/** Anything not stored as an uploaded asset is fetched from somewhere else. */
function isExternal(src: string): boolean {
  return /^https?:\/\//i.test(src.trim());
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function truncate(value: string, length = 60): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}
