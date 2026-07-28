"use client";

import { useState } from "react";
import { BLOCK_META, BLOCK_PURPOSE, type BlockType } from "@/schema/blocks";
import { PURPOSE_META, PURPOSE_ORDER, type LearningPurpose } from "@/schema/purpose";
import { useEditor } from "./store";

/**
 * Add content by *purpose*, not by widget. An author picks what they are trying
 * to do — explain, demonstrate, practise, decide, check, reflect — and the tool
 * offers the handful of things that serve it. This is the difference between an
 * instructional tool and a component graveyard of accordions and carousels.
 */
export function AddContent({ afterBlockId }: { afterBlockId: string | null }) {
  const addBlock = useEditor((state) => state.addBlock);
  const [open, setOpen] = useState<LearningPurpose | null>(null);

  const types = Object.keys(BLOCK_META) as BlockType[];

  return (
    <section className="mt-6 rounded-xl border border-dashed border-studio-line bg-white/60 p-4">
      <h2 className="mb-3 text-sm font-semibold">What do you want the learner to do here?</h2>

      <div className="flex flex-wrap gap-2">
        {PURPOSE_ORDER.map((purpose) => (
          <button
            key={purpose}
            type="button"
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
              open === purpose
                ? "border-studio-brand bg-studio-brand text-white"
                : "border-studio-line bg-white hover:border-studio-brand"
            }`}
            aria-expanded={open === purpose}
            onClick={() => setOpen(open === purpose ? null : purpose)}
          >
            {PURPOSE_META[purpose].label}
          </button>
        ))}
      </div>

      {open ? (
        <div className="mt-4 border-t border-studio-line pt-4">
          <p className="mb-1 text-sm font-medium">{PURPOSE_META[open].question}</p>
          <p className="mb-3 text-xs text-studio-muted">{PURPOSE_META[open].description}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {types
              .filter((type) => BLOCK_PURPOSE[type] === open)
              .map((type) => (
                <li key={type}>
                  <button
                    type="button"
                    className="w-full rounded-lg border border-studio-line bg-white p-3 text-left transition hover:border-studio-brand"
                    onClick={() => {
                      addBlock(type, afterBlockId);
                      setOpen(null);
                    }}
                  >
                    <span className="block text-sm font-semibold">{BLOCK_META[type].label}</span>
                    <span className="mt-0.5 block text-xs text-studio-muted">
                      {BLOCK_META[type].help}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
