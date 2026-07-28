import { z } from "zod";

/**
 * Vivid Studio organises authoring around what the content is *for*, not around
 * a catalogue of widgets. Every block declares a learning purpose, and the
 * "Add content" panel is grouped by these six purposes.
 */
export const LearningPurpose = z.enum([
  "explain",
  "demonstrate",
  "practise",
  "decide",
  "check",
  "reflect",
]);
export type LearningPurpose = z.infer<typeof LearningPurpose>;

export const PURPOSE_META: Record<
  LearningPurpose,
  { label: string; question: string; description: string }
> = {
  explain: {
    label: "Explain",
    question: "What does the learner need to understand?",
    description: "Present a concept with a worked example or visual explanation.",
  },
  demonstrate: {
    label: "Demonstrate",
    question: "What does the task look like when done well?",
    description: "Show a process or guided demonstration, step by step.",
  },
  practise: {
    label: "Practise",
    question: "What should the learner try for themselves?",
    description: "Low-stakes rehearsal with support available.",
  },
  decide: {
    label: "Decide",
    question: "What judgement must the learner exercise?",
    description: "A realistic situation, plausible options and honest consequences.",
  },
  check: {
    label: "Check",
    question: "How will you know they have understood?",
    description: "Questions mapped to an outcome, with feedback that explains why.",
  },
  reflect: {
    label: "Reflect",
    question: "What will the learner take back to work?",
    description: "Retrieval, commitment to action or a personal recap.",
  },
};

export const PURPOSE_ORDER: LearningPurpose[] = [
  "explain",
  "demonstrate",
  "practise",
  "decide",
  "check",
  "reflect",
];
