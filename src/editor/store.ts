"use client";

import { create } from "zustand";
import type { Block, BlockType } from "@/schema/blocks";
import type { Course, Lesson, Outcome, Section, Theme } from "@/schema/course";
import { allLessons } from "@/schema/course";
import { createBlock, createLesson, createOutcome, createSection } from "@/schema/factories";
import type { LearningPurpose } from "@/schema/purpose";

export type WorkspaceMode = "build" | "preview" | "review" | "publish";

const HISTORY_LIMIT = 60;

interface EditorState {
  course: Course;
  selectedLessonId: string;
  selectedBlockId: string | null;
  mode: WorkspaceMode;
  dirty: boolean;
  saving: boolean;
  lastSavedAt: string | null;
  past: Course[];
  future: Course[];

  setMode: (mode: WorkspaceMode) => void;
  selectLesson: (lessonId: string) => void;
  selectBlock: (blockId: string | null) => void;

  updateCourse: (patch: Partial<Course>) => void;
  updateTheme: (patch: Partial<Theme>) => void;

  addSection: () => void;
  renameSection: (sectionId: string, title: string) => void;
  deleteSection: (sectionId: string) => void;
  moveSection: (sectionId: string, direction: -1 | 1) => void;

  addLesson: (sectionId: string) => void;
  updateLesson: (lessonId: string, patch: Partial<Lesson>) => void;
  deleteLesson: (lessonId: string) => void;
  moveLesson: (lessonId: string, direction: -1 | 1) => void;

  addBlock: (type: BlockType, afterBlockId?: string | null) => void;
  updateBlock: (blockId: string, patch: Partial<Block>) => void;
  deleteBlock: (blockId: string) => void;
  moveBlock: (blockId: string, direction: -1 | 1) => void;
  duplicateBlock: (blockId: string) => void;

  addOutcome: () => void;
  updateOutcome: (outcomeId: string, patch: Partial<Outcome>) => void;
  deleteOutcome: (outcomeId: string) => void;

  undo: () => void;
  redo: () => void;
  markSaved: (savedAt: string) => void;
  setSaving: (saving: boolean) => void;
}

/** Structural clone that leaves the previous course object untouched for undo. */
function clone(course: Course): Course {
  return structuredClone(course);
}

export const useEditor = create<EditorState>((set, get) => {
  /**
   * Every mutation funnels through here, so undo, dirty-tracking and autosave
   * are impossible to forget when adding a new action.
   */
  function commit(mutate: (draft: Course) => void) {
    const { course, past } = get();
    const draft = clone(course);
    mutate(draft);
    set({
      course: draft,
      past: [...past, course].slice(-HISTORY_LIMIT),
      future: [],
      dirty: true,
    });
  }

  function lessonsOf(course: Course): Lesson[] {
    return allLessons(course).map(({ lesson }) => lesson);
  }

  function findLessonIn(course: Course, lessonId: string): Lesson | undefined {
    return lessonsOf(course).find((lesson) => lesson.id === lessonId);
  }

  function sectionOfLesson(course: Course, lessonId: string): Section | undefined {
    return course.sections.find((section) =>
      section.lessons.some((lesson) => lesson.id === lessonId),
    );
  }

  return {
    course: undefined as unknown as Course,
    selectedLessonId: "",
    selectedBlockId: null,
    mode: "build",
    dirty: false,
    saving: false,
    lastSavedAt: null,
    past: [],
    future: [],

    setMode: (mode) => set({ mode }),
    selectLesson: (lessonId) => set({ selectedLessonId: lessonId, selectedBlockId: null }),
    selectBlock: (blockId) => set({ selectedBlockId: blockId }),

    updateCourse: (patch) => commit((draft) => Object.assign(draft, patch)),
    updateTheme: (patch) => commit((draft) => Object.assign(draft.theme, patch)),

    addSection: () =>
      commit((draft) => {
        const section = createSection();
        draft.sections.push(section);
        set({ selectedLessonId: section.lessons[0].id, selectedBlockId: null });
      }),

    renameSection: (sectionId, title) =>
      commit((draft) => {
        const section = draft.sections.find((item) => item.id === sectionId);
        if (section) section.title = title;
      }),

    deleteSection: (sectionId) =>
      commit((draft) => {
        draft.sections = draft.sections.filter((section) => section.id !== sectionId);
        const first = lessonsOf(draft)[0];
        set({ selectedLessonId: first?.id ?? "", selectedBlockId: null });
      }),

    moveSection: (sectionId, direction) =>
      commit((draft) => {
        const index = draft.sections.findIndex((section) => section.id === sectionId);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= draft.sections.length) return;
        const [section] = draft.sections.splice(index, 1);
        draft.sections.splice(target, 0, section);
      }),

    addLesson: (sectionId) =>
      commit((draft) => {
        const section = draft.sections.find((item) => item.id === sectionId);
        if (!section) return;
        const lesson = createLesson();
        section.lessons.push(lesson);
        set({ selectedLessonId: lesson.id, selectedBlockId: null });
      }),

    updateLesson: (lessonId, patch) =>
      commit((draft) => {
        const lesson = findLessonIn(draft, lessonId);
        if (lesson) Object.assign(lesson, patch);
      }),

    deleteLesson: (lessonId) =>
      commit((draft) => {
        for (const section of draft.sections) {
          section.lessons = section.lessons.filter((lesson) => lesson.id !== lessonId);
        }
        // Any decision that pointed here would otherwise become a dead branch;
        // preflight reports it, and clearing the destination is the safe repair.
        for (const lesson of lessonsOf(draft)) {
          for (const block of lesson.blocks) {
            if (block.type !== "scenario") continue;
            for (const choice of block.choices) {
              if (choice.destination === lessonId) choice.destination = null;
            }
          }
        }
        if (get().selectedLessonId === lessonId) {
          set({ selectedLessonId: lessonsOf(draft)[0]?.id ?? "", selectedBlockId: null });
        }
      }),

    moveLesson: (lessonId, direction) =>
      commit((draft) => {
        const section = sectionOfLesson(draft, lessonId);
        if (!section) return;
        const index = section.lessons.findIndex((lesson) => lesson.id === lessonId);
        const target = index + direction;
        if (target < 0 || target >= section.lessons.length) return;
        const [lesson] = section.lessons.splice(index, 1);
        section.lessons.splice(target, 0, lesson);
      }),

    addBlock: (type, afterBlockId) =>
      commit((draft) => {
        const lesson = findLessonIn(draft, get().selectedLessonId);
        if (!lesson) return;
        const block = createBlock(type);
        const at = afterBlockId
          ? lesson.blocks.findIndex((item) => item.id === afterBlockId) + 1
          : lesson.blocks.length;
        lesson.blocks.splice(at, 0, block);
        set({ selectedBlockId: block.id });
      }),

    updateBlock: (blockId, patch) =>
      commit((draft) => {
        for (const lesson of lessonsOf(draft)) {
          const index = lesson.blocks.findIndex((block) => block.id === blockId);
          if (index < 0) continue;
          lesson.blocks[index] = { ...lesson.blocks[index], ...patch } as Block;
          return;
        }
      }),

    deleteBlock: (blockId) =>
      commit((draft) => {
        for (const lesson of lessonsOf(draft)) {
          lesson.blocks = lesson.blocks.filter((block) => block.id !== blockId);
        }
        if (get().selectedBlockId === blockId) set({ selectedBlockId: null });
      }),

    moveBlock: (blockId, direction) =>
      commit((draft) => {
        for (const lesson of lessonsOf(draft)) {
          const index = lesson.blocks.findIndex((block) => block.id === blockId);
          if (index < 0) continue;
          const target = index + direction;
          if (target < 0 || target >= lesson.blocks.length) return;
          const [block] = lesson.blocks.splice(index, 1);
          lesson.blocks.splice(target, 0, block);
          return;
        }
      }),

    duplicateBlock: (blockId) =>
      commit((draft) => {
        for (const lesson of lessonsOf(draft)) {
          const index = lesson.blocks.findIndex((block) => block.id === blockId);
          if (index < 0) continue;
          const copy = withFreshIds(structuredClone(lesson.blocks[index]));
          lesson.blocks.splice(index + 1, 0, copy);
          set({ selectedBlockId: copy.id });
          return;
        }
      }),

    addOutcome: () => commit((draft) => void draft.outcomes.push(createOutcome())),

    updateOutcome: (outcomeId, patch) =>
      commit((draft) => {
        const outcome = draft.outcomes.find((item) => item.id === outcomeId);
        if (outcome) Object.assign(outcome, patch);
      }),

    deleteOutcome: (outcomeId) =>
      commit((draft) => {
        draft.outcomes = draft.outcomes.filter((outcome) => outcome.id !== outcomeId);
        for (const lesson of lessonsOf(draft)) {
          lesson.outcomeIds = lesson.outcomeIds.filter((id) => id !== outcomeId);
          for (const block of lesson.blocks) {
            if ((block.type === "mcq" || block.type === "scenario") && block.outcomeId === outcomeId) {
              block.outcomeId = null;
            }
          }
        }
      }),

    undo: () => {
      const { past, course, future } = get();
      if (past.length === 0) return;
      set({
        course: past[past.length - 1],
        past: past.slice(0, -1),
        future: [course, ...future].slice(0, HISTORY_LIMIT),
        dirty: true,
      });
    },

    redo: () => {
      const { past, course, future } = get();
      if (future.length === 0) return;
      set({
        course: future[0],
        future: future.slice(1),
        past: [...past, course].slice(-HISTORY_LIMIT),
        dirty: true,
      });
    },

    markSaved: (savedAt) => set({ dirty: false, saving: false, lastSavedAt: savedAt }),
    setSaving: (saving) => set({ saving }),
  };
});

/** Duplicated blocks need new ids, or two blocks share one runtime state slot. */
function withFreshIds(block: Block): Block {
  const suffix = Math.random().toString(36).slice(2, 8);
  const next = { ...block, id: `${block.id}_${suffix}` } as Block;
  if (next.type === "mcq") {
    next.options = next.options.map((option) => ({ ...option, id: `${option.id}_${suffix}` }));
  } else if (next.type === "scenario") {
    next.choices = next.choices.map((choice) => ({ ...choice, id: `${choice.id}_${suffix}` }));
  } else if (next.type === "accordion") {
    next.items = next.items.map((item) => ({ ...item, id: `${item.id}_${suffix}` }));
  } else if (next.type === "steps") {
    next.steps = next.steps.map((step) => ({ ...step, id: `${step.id}_${suffix}` }));
  }
  return next;
}

export function initialiseEditor(course: Course) {
  const firstLesson = allLessons(course)[0]?.lesson;
  useEditor.setState({
    course,
    selectedLessonId: firstLesson?.id ?? "",
    selectedBlockId: null,
    mode: "build",
    dirty: false,
    saving: false,
    lastSavedAt: course.updatedAt,
    past: [],
    future: [],
  });
}

export function useSelectedLesson(): Lesson | undefined {
  return useEditor((state) =>
    state.course ? findLessonById(state.course, state.selectedLessonId) : undefined,
  );
}

export function findLessonById(course: Course, lessonId: string): Lesson | undefined {
  return allLessons(course).find(({ lesson }) => lesson.id === lessonId)?.lesson;
}

export function purposeOfLesson(lesson: Lesson): LearningPurpose {
  return lesson.purpose;
}
