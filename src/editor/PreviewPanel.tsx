"use client";

import { useEffect, useRef, useState } from "react";
import { useEditor } from "./store";

type Device = "desktop" | "tablet" | "mobile";

const WIDTHS: Record<Device, string> = {
  desktop: "100%",
  tablet: "820px",
  mobile: "390px",
};

/**
 * Preview loads the published artefact itself in an iframe — the same HTML the
 * SCORM package ships — so what an author approves is what a learner receives.
 */
export function PreviewPanel() {
  const course = useEditor((state) => state.course);
  const dirty = useEditor((state) => state.dirty);
  const [device, setDevice] = useState<Device>("desktop");
  const [nonce, setNonce] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);

  // Re-fetch when the author returns to preview after editing.
  useEffect(() => {
    if (!dirty) setNonce((value) => value + 1);
  }, [dirty]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-studio-line bg-white px-4 py-2">
        <fieldset className="flex items-center gap-1">
          <legend className="sr-only">Preview size</legend>
          {(["desktop", "tablet", "mobile"] as Device[]).map((option) => (
            <button
              key={option}
              type="button"
              className={`rounded-lg px-3 py-1.5 text-sm capitalize ${
                device === option
                  ? "bg-studio-brand text-white"
                  : "text-studio-muted hover:bg-studio-bg"
              }`}
              aria-pressed={device === option}
              onClick={() => setDevice(option)}
            >
              {option}
            </button>
          ))}
        </fieldset>

        <button
          type="button"
          className="rounded-lg border border-studio-line px-3 py-1.5 text-sm hover:border-studio-brand"
          onClick={() => setNonce((value) => value + 1)}
        >
          Reload
        </button>

        <p className="ml-auto text-xs text-studio-muted">
          No LMS is connected here, so progress is stored in this browser.
        </p>
      </div>

      <div className="flex-1 overflow-auto bg-studio-bg p-4">
        <div
          className="mx-auto h-full overflow-hidden rounded-xl border border-studio-line bg-white shadow-sm"
          style={{ width: WIDTHS[device], maxWidth: "100%" }}
        >
          <iframe
            ref={frame}
            key={nonce}
            title={`Preview of ${course.title}`}
            src={`/api/courses/${course.id}/preview?v=${nonce}`}
            className="h-full w-full"
          />
        </div>
      </div>
    </div>
  );
}
