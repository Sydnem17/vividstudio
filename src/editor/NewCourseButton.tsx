"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function NewCourseButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className="rounded-lg bg-studio-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const response = await fetch("/api/courses", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          });
          const course = await response.json();
          router.push(`/build/${course.id}`);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Creating…" : "New course"}
    </button>
  );
}
