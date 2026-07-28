import { nanoid } from "nanoid";
import type { Block, BlockType } from "./blocks";
import type { Course, Lesson, Outcome, Section } from "./course";
import type { LearningPurpose } from "./purpose";

export const newId = (prefix: string) => `${prefix}_${nanoid(8)}`;

/**
 * New blocks arrive with sensible, already-accessible defaults. ATAG Part B:
 * the accessible option must be the default, not an opt-in.
 */
export function createBlock(type: BlockType): Block {
  const id = newId("b");
  switch (type) {
    case "heading":
      return { id, type, level: 2, text: "New section heading" };
    case "text":
      return { id, type, text: "" };
    case "list":
      return { id, type, ordered: false, items: [""] };
    case "image":
      return { id, type, src: "", alt: "", decorative: false, width: "wide" };
    case "callout":
      return { id, type, tone: "note", title: "", body: "" };
    case "keyPoints":
      return { id, type, title: "The essentials", points: [""] };
    case "steps":
      return {
        id,
        type,
        title: "",
        steps: [{ id: newId("s"), title: "First step", body: "" }],
      };
    case "accordion":
      return {
        id,
        type,
        title: "",
        items: [{ id: newId("i"), summary: "Tell me more", detail: "" }],
      };
    case "flipCard":
      return {
        id,
        type,
        front: "",
        back: "",
        frontLabel: "Show the answer",
        backLabel: "Show the prompt",
      };
    case "scenario":
      return {
        id,
        type,
        situation: "",
        prompt: "What do you do?",
        allowRetry: true,
        scoreKey: "",
        outcomeId: null,
        choices: [
          {
            id: newId("c"),
            text: "",
            consequence: "",
            why: "",
            scoreDelta: 0,
            quality: "best",
            destination: null,
          },
          {
            id: newId("c"),
            text: "",
            consequence: "",
            why: "",
            scoreDelta: 0,
            quality: "poor",
            destination: null,
          },
        ],
      };
    case "mcq":
      return {
        id,
        type,
        stem: "",
        multiple: false,
        shuffle: false,
        attempts: 2,
        feedbackTiming: "immediate",
        points: 1,
        outcomeId: null,
        practiceOnly: false,
        options: [
          { id: newId("o"), text: "", correct: true, feedback: "" },
          { id: newId("o"), text: "", correct: false, feedback: "" },
        ],
      };
    case "reflection":
      return { id, type, prompt: "", placeholder: "Your notes…", minWords: 0 };
    case "divider":
      return { id, type };
  }
}

export function createLesson(title = "New lesson", purpose: LearningPurpose = "explain"): Lesson {
  return {
    id: newId("l"),
    title,
    purpose,
    outcomeIds: [],
    blocks: [],
    branchTargetOnly: false,
  };
}

export function createSection(title = "New section"): Section {
  return { id: newId("sec"), title, lessons: [createLesson()] };
}

export function createOutcome(statement = ""): Outcome {
  return { id: newId("out"), statement, evidence: "" };
}

export function createCourse(title = "Untitled course"): Course {
  const now = new Date().toISOString();
  return {
    id: newId("crs"),
    title,
    description: "",
    identifier: slugify(title) || "vivid-course",
    version: "1.0",
    language: "en-AU",
    outcomes: [],
    sections: [createSection("Getting started")],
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
  };
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
