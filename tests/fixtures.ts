import type { Block } from "@/schema/blocks";
import type { Course, Lesson } from "@/schema/course";

export function lesson(id: string, title: string, blocks: Block[] = []): Lesson {
  return { id, title, purpose: "explain", outcomeIds: [], blocks, branchTargetOnly: false };
}

export function mcq(id: string, overrides: Partial<Extract<Block, { type: "mcq" }>> = {}) {
  return {
    id,
    type: "mcq" as const,
    stem: "Which control removes the hazard entirely?",
    multiple: false,
    shuffle: false,
    attempts: 2,
    feedbackTiming: "immediate" as const,
    points: 1,
    outcomeId: null,
    practiceOnly: false,
    options: [
      { id: `${id}-a`, text: "Elimination", correct: true, feedback: "Yes — the hazard is gone." },
      { id: `${id}-b`, text: "A sign", correct: false, feedback: "A sign warns but changes nothing." },
    ],
    ...overrides,
  };
}

export function scenario(id: string, overrides: Partial<Extract<Block, { type: "scenario" }>> = {}) {
  return {
    id,
    type: "scenario" as const,
    situation: "A pallet is blocking the fire exit at the end of a long shift.",
    prompt: "What do you do?",
    allowRetry: true,
    scoreKey: "safety",
    outcomeId: null,
    choices: [
      {
        id: `${id}-a`,
        text: "Move it now and log it",
        consequence: "The exit is clear within a minute.",
        why: "Access must be kept clear at all times.",
        scoreDelta: 1,
        quality: "best" as const,
        destination: null,
      },
      {
        id: `${id}-b`,
        text: "Leave it for the morning shift",
        consequence: "The exit stays blocked overnight.",
        why: "A blocked exit is a risk regardless of the hour.",
        scoreDelta: -1,
        quality: "poor" as const,
        destination: null,
      },
    ],
    ...overrides,
  };
}

export function course(overrides: Partial<Course> = {}): Course {
  const now = "2026-01-01T00:00:00.000Z";
  return {
    id: "crs_test",
    title: "Working Safely at Height",
    description: "",
    identifier: "working-safely",
    version: "1.0",
    language: "en-AU",
    outcomes: [],
    sections: [
      {
        id: "sec_1",
        title: "Before you start",
        lessons: [
          lesson("l1", "Why this matters", [
            { id: "b1", type: "text", text: "Falls remain the largest single cause of harm." },
          ]),
          lesson("l2", "Check yourself", [mcq("q1")]),
        ],
      },
    ],
    theme: {
      brand: "#1f5f5b",
      brandContrast: "#ffffff",
      accent: "#c2571a",
      ink: "#1a1d1c",
      surface: "#ffffff",
      muted: "#f4f6f5",
      fontHeading: "system-ui, sans-serif",
      fontBody: "system-ui, sans-serif",
      radius: 10,
      contentWidth: 720,
    },
    completion: { rule: "allLessons", masteryScore: 80 },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
