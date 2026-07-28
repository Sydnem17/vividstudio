"use client";

import { useState } from "react";
import { allLessons } from "@/schema/course";
import { useEditor } from "./store";

/**
 * Outcomes sit under the structure, not in a settings dialog, because they are
 * the thing authoring should start from: what must the learner be able to do,
 * and what evidence would prove it. The count beside each one is how many
 * questions or decisions currently provide that evidence.
 */
export function OutcomesPanel() {
  const course = useEditor((state) => state.course);
  const addOutcome = useEditor((state) => state.addOutcome);
  const updateOutcome = useEditor((state) => state.updateOutcome);
  const deleteOutcome = useEditor((state) => state.deleteOutcome);
  const [open, setOpen] = useState(true);

  const evidenceCount = new Map<string, number>();
  for (const { lesson } of allLessons(course)) {
    for (const block of lesson.blocks) {
      if ((block.type === "mcq" || block.type === "scenario") && block.outcomeId) {
        evidenceCount.set(block.outcomeId, (evidenceCount.get(block.outcomeId) ?? 0) + 1);
      }
    }
  }

  return (
    <section className="border-t border-studio-line bg-white/60">
      <h2>
        <button
          type="button"
          className="flex w-full items-center justify-between px-4 py-3 text-left"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span className="text-xs font-semibold uppercase tracking-widest text-studio-muted">
            Outcomes ({course.outcomes.length})
          </span>
          <span aria-hidden="true" className="text-studio-muted">
            {open ? "▾" : "▸"}
          </span>
        </button>
      </h2>

      {open ? (
        <div className="max-h-64 overflow-y-auto px-3 pb-3">
          {course.outcomes.length === 0 ? (
            <p className="px-1 pb-2 text-xs text-studio-muted">
              Start here: what must the learner be able to do differently?
            </p>
          ) : null}

          <ul className="grid gap-2">
            {course.outcomes.map((outcome) => {
              const count = evidenceCount.get(outcome.id) ?? 0;
              return (
                <li key={outcome.id} className="rounded-lg border border-studio-line bg-white p-2">
                  <textarea
                    className="w-full resize-none rounded border border-transparent bg-transparent p-1 text-xs hover:border-studio-line focus:border-studio-line"
                    rows={2}
                    value={outcome.statement}
                    aria-label="Outcome statement"
                    placeholder="The learner can…"
                    onChange={(event) =>
                      updateOutcome(outcome.id, { statement: event.target.value })
                    }
                  />
                  <div className="mt-1 flex items-center justify-between px-1">
                    <span
                      className={`text-[11px] ${count === 0 ? "text-studio-accent" : "text-studio-muted"}`}
                    >
                      {count === 0 ? "Nothing assesses this" : `${count} assessing`}
                    </span>
                    <button
                      type="button"
                      className="text-[11px] text-studio-muted hover:text-studio-accent"
                      onClick={() => deleteOutcome(outcome.id)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            className="mt-2 w-full rounded-lg border border-dashed border-studio-line px-3 py-2 text-xs font-semibold text-studio-brand hover:border-studio-brand"
            onClick={addOutcome}
          >
            + Outcome
          </button>
        </div>
      ) : null}
    </section>
  );
}
