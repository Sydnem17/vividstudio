"use client";

import { useMemo } from "react";
import { BlockView } from "@/renderer/BlockView";
import { editorResolver } from "@/renderer/assets";
import { learnerCss } from "@/renderer/styles";
import { interactionIndex } from "@/schema/course";
import { AddContent } from "./AddContent";
import { useEditor, useSelectedLesson } from "./store";

/**
 * The canvas shows the real learner rendering, styled with the real learner
 * stylesheet. Authors select a block here and edit it in the inspector, rather
 * than working through a detached form that only approximates the result.
 */
export function Canvas() {
  const course = useEditor((state) => state.course);
  const lesson = useSelectedLesson();
  const selectedBlockId = useEditor((state) => state.selectedBlockId);
  const selectBlock = useEditor((state) => state.selectBlock);
  const updateLesson = useEditor((state) => state.updateLesson);
  const moveBlock = useEditor((state) => state.moveBlock);
  const deleteBlock = useEditor((state) => state.deleteBlock);
  const duplicateBlock = useEditor((state) => state.duplicateBlock);
  const resolveAsset = useMemo(() => editorResolver(course.id), [course.id]);

  if (!lesson) {
    return (
      <div className="p-10 text-center text-studio-muted">
        Select a lesson, or add one to get started.
      </div>
    );
  }

  const indices: Record<string, number> = {};
  interactionIndex(course).forEach((entry, index) => {
    indices[entry.blockId] = index;
  });

  return (
    <div className="mx-auto max-w-3xl px-8 py-8">
      <style>{learnerCss(course.theme)}</style>

      <input
        className="mb-6 w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-3xl font-semibold hover:border-studio-line focus:border-studio-line"
        value={lesson.title}
        aria-label="Lesson title"
        onChange={(event) => updateLesson(lesson.id, { title: event.target.value })}
      />

      <div className="vs-canvas">
        <div className="vs-app">
          {lesson.blocks.map((block, index) => {
            const selected = block.id === selectedBlockId;
            return (
              <div
                key={block.id}
                className="block-shell mb-3"
                data-selected={selected}
                // The wrapper is a button-like region: clicking selects the
                // block for editing without activating the preview controls.
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={`${block.type} block`}
                onClick={() => selectBlock(block.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    selectBlock(block.id);
                  }
                }}
              >
                {selected ? (
                  <div className="absolute -top-3 right-2 z-10 flex gap-0.5 rounded-lg border border-studio-line bg-white px-1 py-0.5 shadow-sm">
                    <ToolButton
                      label="Move up"
                      disabled={index === 0}
                      onClick={() => moveBlock(block.id, -1)}
                    >
                      ↑
                    </ToolButton>
                    <ToolButton
                      label="Move down"
                      disabled={index === lesson.blocks.length - 1}
                      onClick={() => moveBlock(block.id, 1)}
                    >
                      ↓
                    </ToolButton>
                    <ToolButton label="Duplicate" onClick={() => duplicateBlock(block.id)}>
                      ⧉
                    </ToolButton>
                    <ToolButton label="Delete" onClick={() => deleteBlock(block.id)}>
                      ×
                    </ToolButton>
                  </div>
                ) : null}

                {isEmpty(block) ? (
                  <p className="rounded border border-dashed border-studio-line px-3 py-4 text-sm text-studio-muted">
                    Empty {block.type} block — add its content in the panel on the right.
                  </p>
                ) : (
                  <BlockView
                    block={block}
                    interactionIndex={indices[block.id]}
                    resolveAsset={resolveAsset}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <AddContent afterBlockId={selectedBlockId} />
    </div>
  );
}

function ToolButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="h-7 w-7 rounded text-studio-muted hover:bg-studio-bg hover:text-studio-ink disabled:opacity-30"
      title={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      <span aria-hidden="true">{children}</span>
      <span className="sr-only">{label}</span>
    </button>
  );
}

/** A block with nothing in it renders to nothing, so the canvas says so. */
function isEmpty(block: { type: string } & Record<string, unknown>): boolean {
  switch (block.type) {
    case "text":
      return !(block.text as string).trim();
    case "image":
      return !(block.src as string);
    case "mcq":
      return !(block.stem as string).trim();
    case "scenario":
      return !(block.situation as string).trim();
    case "reflection":
      return !(block.prompt as string).trim();
    case "flipCard":
      return !(block.front as string).trim() && !(block.back as string).trim();
    default:
      return false;
  }
}
