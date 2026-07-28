"use client";

import { useEffect, useRef } from "react";
import { useEditor } from "./store";

/**
 * Autosave with a short debounce. Authors should never have to think about
 * saving; the only thing they should notice is the status in the top bar.
 */
export function useAutosave(delay = 900) {
  const course = useEditor((state) => state.course);
  const dirty = useEditor((state) => state.dirty);
  const markSaved = useEditor((state) => state.markSaved);
  const setSaving = useEditor((state) => state.setSaving);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!dirty || !course) return;
    if (timer.current) clearTimeout(timer.current);

    timer.current = setTimeout(async () => {
      setSaving(true);
      try {
        const response = await fetch(`/api/courses/${course.id}`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(course),
        });
        if (response.ok) {
          const saved = await response.json();
          markSaved(saved.updatedAt);
        } else {
          setSaving(false);
        }
      } catch {
        // Offline or the server restarted: stay dirty and try again on the next
        // edit rather than silently dropping the author's work.
        setSaving(false);
      }
    }, delay);

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [course, dirty, delay, markSaved, setSaving]);
}

/** Warns before closing a tab with work that has not reached the server. */
export function useUnsavedGuard() {
  const dirty = useEditor((state) => state.dirty);
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
}
