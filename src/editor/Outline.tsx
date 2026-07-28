"use client";

import { useEditor } from "./store";
import { PURPOSE_META } from "@/schema/purpose";

/**
 * The learning structure, not a slide reel. Reordering is done with real
 * buttons rather than drag-only handles: it is faster with a keyboard, works
 * with a screen reader, and does not disappear on a touch device.
 */
export function Outline() {
  const course = useEditor((state) => state.course);
  const selectedLessonId = useEditor((state) => state.selectedLessonId);
  const selectLesson = useEditor((state) => state.selectLesson);
  const addLesson = useEditor((state) => state.addLesson);
  const addSection = useEditor((state) => state.addSection);
  const moveLesson = useEditor((state) => state.moveLesson);
  const deleteLesson = useEditor((state) => state.deleteLesson);
  const renameSection = useEditor((state) => state.renameSection);
  const moveSection = useEditor((state) => state.moveSection);
  const deleteSection = useEditor((state) => state.deleteSection);

  return (
    <nav aria-label="Course structure" className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-studio-muted">
          Structure
        </h2>
        <button
          type="button"
          className="rounded px-2 py-1 text-xs font-semibold text-studio-brand hover:bg-studio-bg"
          onClick={addSection}
        >
          + Section
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {course.sections.map((section, sectionIndex) => (
          <section key={section.id} className="mb-4">
            <div className="group flex items-center gap-1 px-2">
              <input
                className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-1 text-sm font-semibold hover:border-studio-line focus:border-studio-line"
                value={section.title}
                aria-label={`Section ${sectionIndex + 1} title`}
                onChange={(event) => renameSection(section.id, event.target.value)}
              />
              <MoveButtons
                label={`section ${section.title}`}
                onUp={() => moveSection(section.id, -1)}
                onDown={() => moveSection(section.id, 1)}
                onDelete={
                  course.sections.length > 1 ? () => deleteSection(section.id) : undefined
                }
              />
            </div>

            <ul className="mt-1">
              {section.lessons.map((lesson) => {
                const selected = lesson.id === selectedLessonId;
                return (
                  <li key={lesson.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left text-sm ${
                        selected
                          ? "bg-white font-semibold shadow-[inset_0_0_0_1px_var(--color-studio-line)]"
                          : "hover:bg-white/70"
                      }`}
                      aria-current={selected ? "true" : undefined}
                      onClick={() => selectLesson(lesson.id)}
                    >
                      <span
                        className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-studio-muted ring-1 ring-studio-line"
                        title={PURPOSE_META[lesson.purpose].label}
                      >
                        {PURPOSE_META[lesson.purpose].label.slice(0, 3)}
                      </span>
                      <span className="truncate">{lesson.title}</span>
                      {lesson.branchTargetOnly ? (
                        <span
                          className="shrink-0 text-[10px] text-studio-accent"
                          title="Reached only by a decision"
                        >
                          ↳
                        </span>
                      ) : null}
                    </button>
                    <MoveButtons
                      label={`lesson ${lesson.title}`}
                      onUp={() => moveLesson(lesson.id, -1)}
                      onDown={() => moveLesson(lesson.id, 1)}
                      onDelete={() => deleteLesson(lesson.id)}
                    />
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              className="ml-2 mt-1 rounded px-2 py-1 text-xs font-semibold text-studio-brand hover:bg-white"
              onClick={() => addLesson(section.id)}
            >
              + Lesson
            </button>
          </section>
        ))}
      </div>
    </nav>
  );
}

function MoveButtons({
  label,
  onUp,
  onDown,
  onDelete,
}: {
  label: string;
  onUp: () => void;
  onDown: () => void;
  onDelete?: () => void;
}) {
  return (
    <span className="flex shrink-0 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
      <IconButton label={`Move ${label} up`} onClick={onUp}>
        ↑
      </IconButton>
      <IconButton label={`Move ${label} down`} onClick={onDown}>
        ↓
      </IconButton>
      {onDelete ? (
        <IconButton label={`Delete ${label}`} onClick={onDelete}>
          ×
        </IconButton>
      ) : null}
    </span>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="h-7 w-7 rounded text-studio-muted hover:bg-white hover:text-studio-ink"
      onClick={onClick}
      title={label}
    >
      <span aria-hidden="true">{children}</span>
      <span className="sr-only">{label}</span>
    </button>
  );
}
