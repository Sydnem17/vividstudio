"use client";

import Link from "next/link";
import { useMemo } from "react";
import { runPreflight } from "@/publish/preflight";
import { useEditor, type WorkspaceMode } from "./store";

const MODES: { value: WorkspaceMode; label: string }[] = [
  { value: "build", label: "Build" },
  { value: "preview", label: "Preview" },
  { value: "review", label: "Review" },
  { value: "publish", label: "Publish" },
];

/**
 * Workflow, not formatting clutter. The top bar carries where you are in the
 * process and the state of the project — never text styling, which belongs
 * beside the thing being styled.
 */
export function TopBar() {
  const course = useEditor((state) => state.course);
  const mode = useEditor((state) => state.mode);
  const setMode = useEditor((state) => state.setMode);
  const dirty = useEditor((state) => state.dirty);
  const saving = useEditor((state) => state.saving);
  const undo = useEditor((state) => state.undo);
  const redo = useEditor((state) => state.redo);
  const canUndo = useEditor((state) => state.past.length > 0);
  const canRedo = useEditor((state) => state.future.length > 0);
  const updateCourse = useEditor((state) => state.updateCourse);

  const blockers = useMemo(() => runPreflight(course).counts.blocker, [course]);

  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-studio-line bg-white px-4 py-2">
      <Link
        href="/"
        className="rounded px-2 py-1 text-sm font-semibold text-studio-brand hover:bg-studio-bg"
      >
        Vivid Studio
      </Link>

      <input
        className="min-w-40 max-w-72 flex-1 rounded border border-transparent bg-transparent px-2 py-1 text-sm font-semibold hover:border-studio-line focus:border-studio-line"
        value={course.title}
        aria-label="Course title"
        onChange={(event) => updateCourse({ title: event.target.value })}
      />

      <nav aria-label="Workflow" className="flex items-center gap-1">
        {MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`relative rounded-lg px-3 py-1.5 text-sm font-medium ${
              mode === item.value
                ? "bg-studio-brand text-white"
                : "text-studio-muted hover:bg-studio-bg"
            }`}
            aria-current={mode === item.value ? "page" : undefined}
            onClick={() => setMode(item.value)}
          >
            {item.label}
            {item.value === "review" && blockers > 0 ? (
              <span
                className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-studio-accent px-1 text-[11px] font-semibold text-white"
                aria-label={`${blockers} must-fix problems`}
              >
                {blockers}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          className="rounded px-2 py-1 text-sm text-studio-muted hover:bg-studio-bg disabled:opacity-40"
          onClick={undo}
          disabled={!canUndo}
        >
          Undo
        </button>
        <button
          type="button"
          className="rounded px-2 py-1 text-sm text-studio-muted hover:bg-studio-bg disabled:opacity-40"
          onClick={redo}
          disabled={!canRedo}
        >
          Redo
        </button>
        <p className="ml-2 min-w-24 text-right text-xs text-studio-muted" role="status">
          {saving ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}
        </p>
      </div>
    </header>
  );
}
