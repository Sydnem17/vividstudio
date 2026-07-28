import { z } from "zod";
import { LearningPurpose } from "./purpose";

/**
 * Blocks are declarative. The same node renders to the editor canvas, to
 * standalone HTML, into a SCORM package and (later) to PDF — so nothing here
 * may carry presentation-only or runtime-only state.
 */

const id = z.string().min(1);

/** Inline text supports a deliberately small markdown subset: **bold**, _italic_, `code`, [link](url). */
export const RichText = z.string();

const BlockBase = z.object({
  id,
  /** Optional author note, never rendered to the learner. */
  note: z.string().optional(),
});

// ─── Explain ─────────────────────────────────────────────────────────────────

export const HeadingBlock = BlockBase.extend({
  type: z.literal("heading"),
  /** Restricted to h2/h3: the lesson title owns h1, so structure stays valid. */
  level: z.union([z.literal(2), z.literal(3)]),
  text: z.string(),
});

export const TextBlock = BlockBase.extend({
  type: z.literal("text"),
  text: RichText,
});

export const ListBlock = BlockBase.extend({
  type: z.literal("list"),
  ordered: z.boolean().default(false),
  items: z.array(RichText).min(1),
});

/** Intrinsic pixel size, so markup can reserve space and avoid layout shift. */
const Intrinsic = {
  naturalWidth: z.number().int().min(0).optional(),
  naturalHeight: z.number().int().min(0).optional(),
};

export const ImageBlock = BlockBase.extend({
  type: z.literal("image"),
  /** Either `asset:<id>` for uploaded media, or an external https URL. */
  src: z.string(),
  ...Intrinsic,
  /** Empty alt is only valid when `decorative` is true — enforced by preflight. */
  alt: z.string().default(""),
  decorative: z.boolean().default(false),
  caption: z.string().optional(),
  /** Long description for complex images (charts, diagrams). */
  longDescription: z.string().optional(),
  width: z.enum(["full", "wide", "inline"]).default("wide"),
});

export const CalloutBlock = BlockBase.extend({
  type: z.literal("callout"),
  tone: z.enum(["note", "important", "tip", "warning"]).default("note"),
  title: z.string().default(""),
  body: RichText,
});

export const KeyPointsBlock = BlockBase.extend({
  type: z.literal("keyPoints"),
  title: z.string().default("The essentials"),
  points: z.array(RichText).min(1),
});

// ─── Demonstrate ─────────────────────────────────────────────────────────────

export const StepsBlock = BlockBase.extend({
  type: z.literal("steps"),
  title: z.string().default(""),
  steps: z
    .array(
      z.object({
        id,
        title: z.string(),
        body: RichText.default(""),
        image: z.object({ src: z.string(), alt: z.string(), ...Intrinsic }).optional(),
      }),
    )
    .min(1),
});

// ─── Practise ────────────────────────────────────────────────────────────────

export const AccordionBlock = BlockBase.extend({
  type: z.literal("accordion"),
  title: z.string().default(""),
  items: z
    .array(z.object({ id, summary: z.string(), detail: RichText.default("") }))
    .min(1),
});

export const FlipCardBlock = BlockBase.extend({
  type: z.literal("flipCard"),
  /** Rendered as a keyboard-operable button; never hover-only. */
  front: RichText,
  back: RichText,
  frontLabel: z.string().default("Show the answer"),
  backLabel: z.string().default("Show the prompt"),
});

// ─── Decide ──────────────────────────────────────────────────────────────────

export const ScenarioChoice = z.object({
  id,
  text: z.string(),
  /** What happens next — the honest outcome of this choice. */
  consequence: RichText.default(""),
  /** Why it played out that way. Feedback that only says "Incorrect" teaches nothing. */
  why: RichText.default(""),
  /** Contributes to a named score (e.g. a hidden risk score accumulated across decisions). */
  scoreDelta: z.number().default(0),
  /** Optional preferred/acceptable marker, used for scoring and for the alignment report. */
  quality: z.enum(["best", "acceptable", "poor"]).default("acceptable"),
  /** Lesson id to jump to, or null to continue in sequence. */
  destination: z.string().nullable().default(null),
});

export const ScenarioBlock = BlockBase.extend({
  type: z.literal("scenario"),
  situation: RichText,
  prompt: z.string().default("What do you do?"),
  image: z.object({ src: z.string(), alt: z.string(), ...Intrinsic }).optional(),
  choices: z.array(ScenarioChoice).min(2),
  allowRetry: z.boolean().default(true),
  /** Name of the score bucket this decision feeds, e.g. "safety". */
  scoreKey: z.string().default(""),
  outcomeId: z.string().nullable().default(null),
});

// ─── Check ───────────────────────────────────────────────────────────────────

export const McqOption = z.object({
  id,
  text: z.string(),
  correct: z.boolean().default(false),
  /** Per-option feedback — the difference between a quiz and a teaching moment. */
  feedback: RichText.default(""),
});

export const McqBlock = BlockBase.extend({
  type: z.literal("mcq"),
  stem: RichText,
  options: z.array(McqOption).min(2),
  /** true → checkboxes and partial credit; false → radio group. */
  multiple: z.boolean().default(false),
  shuffle: z.boolean().default(false),
  attempts: z.number().int().min(1).max(9).default(2),
  feedbackTiming: z.enum(["immediate", "onSubmit"]).default("immediate"),
  points: z.number().min(0).default(1),
  /** Links the question to a learning outcome so alignment can be checked. */
  outcomeId: z.string().nullable().default(null),
  /** Excluded from scoring — a knowledge check rather than assessment evidence. */
  practiceOnly: z.boolean().default(false),
});

// ─── Reflect ─────────────────────────────────────────────────────────────────

export const ReflectionBlock = BlockBase.extend({
  type: z.literal("reflection"),
  prompt: RichText,
  placeholder: z.string().default("Your notes…"),
  /** Reflections stay on the learner's device; they are never sent to the LMS. */
  minWords: z.number().int().min(0).default(0),
});

export const DividerBlock = BlockBase.extend({
  type: z.literal("divider"),
});

// ─── Union ───────────────────────────────────────────────────────────────────

export const Block = z.discriminatedUnion("type", [
  HeadingBlock,
  TextBlock,
  ListBlock,
  ImageBlock,
  CalloutBlock,
  KeyPointsBlock,
  StepsBlock,
  AccordionBlock,
  FlipCardBlock,
  ScenarioBlock,
  McqBlock,
  ReflectionBlock,
  DividerBlock,
]);

export type Block = z.infer<typeof Block>;
export type BlockType = Block["type"];
export type ScenarioBlock = z.infer<typeof ScenarioBlock>;
export type McqBlock = z.infer<typeof McqBlock>;
export type ImageBlock = z.infer<typeof ImageBlock>;

/** Which purpose each block type belongs to in the Add content panel. */
export const BLOCK_PURPOSE: Record<BlockType, LearningPurpose> = {
  heading: "explain",
  text: "explain",
  list: "explain",
  image: "explain",
  callout: "explain",
  keyPoints: "explain",
  steps: "demonstrate",
  accordion: "practise",
  flipCard: "practise",
  scenario: "decide",
  mcq: "check",
  reflection: "reflect",
  divider: "explain",
};

export const BLOCK_META: Record<BlockType, { label: string; help: string }> = {
  heading: { label: "Section heading", help: "Signals a new teaching point." },
  text: { label: "Text", help: "A short paragraph. One idea at a time." },
  list: { label: "List", help: "Break a set of items out of a paragraph." },
  image: { label: "Image", help: "A visual that explains rather than decorates." },
  callout: { label: "Callout", help: "Draw attention to something that matters." },
  keyPoints: { label: "Key points", help: "Signal the essentials before moving on." },
  steps: { label: "Process steps", help: "Show a task in the order it is performed." },
  accordion: { label: "Reveal", help: "Optional supporting detail, on request." },
  flipCard: { label: "Flip card", help: "Retrieval practice: prompt, then answer." },
  scenario: { label: "Decision", help: "A situation, realistic options and consequences." },
  mcq: { label: "Question", help: "Check understanding with feedback per option." },
  reflection: { label: "Reflection", help: "A private note the learner keeps." },
  divider: { label: "Divider", help: "A visual break between ideas." },
};

/** Blocks the learner interacts with, and whose state must survive a resume. */
export const INTERACTIVE_BLOCK_TYPES = ["mcq", "scenario", "reflection"] as const;

export function isInteractive(block: Block): boolean {
  return (INTERACTIVE_BLOCK_TYPES as readonly string[]).includes(block.type);
}

/** Blocks that carry assessment weight (i.e. contribute to the reported score). */
export function isScored(block: Block): boolean {
  if (block.type === "mcq") return !block.practiceOnly;
  if (block.type === "scenario") return block.scoreKey !== "";
  return false;
}
