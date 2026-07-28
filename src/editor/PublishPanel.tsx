"use client";

import { useEffect, useMemo, useState } from "react";
import { estimateSuspend } from "@/runtime/estimate";
import { runPreflight } from "@/publish/preflight";
import { NumberField, SelectField, TextField } from "./fields";
import { useEditor } from "./store";

export function PublishPanel() {
  const course = useEditor((state) => state.course);
  const dirty = useEditor((state) => state.dirty);
  const updateCourse = useEditor((state) => state.updateCourse);
  const setMode = useEditor((state) => state.setMode);
  const [busy, setBusy] = useState<string | null>(null);

  const report = useMemo(() => runPreflight(course), [course]);
  const suspend = useMemo(() => estimateSuspend(course), [course]);
  const suspendPercent = Math.min(100, Math.round((suspend.characters / 4096) * 100));

  // Media lives on the server, so its weight has to be asked for rather than
  // computed from the course document.
  const [assets, setAssets] = useState<{
    count: number;
    totalBytes: number;
    missing: string[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/courses/${course.id}/publish`)
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (!cancelled && body?.assets) setAssets(body.assets);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [course.id, dirty]);

  async function download(target: "scorm12" | "web") {
    setBusy(target);
    try {
      const response = await fetch(`/api/courses/${course.id}/publish?target=${target}`, {
        method: "POST",
      });
      if (!response.ok) throw new Error(await response.text());
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        response.headers
          .get("content-disposition")
          ?.match(/filename="([^"]+)"/)?.[1] ?? `${course.identifier}.zip`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-8 py-8">
      <h1 className="text-2xl font-semibold">Publish</h1>

      {dirty ? (
        <p className="mt-4 rounded-lg border border-studio-accent/40 bg-studio-accent/5 p-3 text-sm">
          You have unsaved changes. They are saved automatically — publishing uses the last saved
          version.
        </p>
      ) : null}

      <section className="mt-6 rounded-xl border border-studio-line bg-white p-5">
        <h2 className="text-sm font-semibold">Before you upload</h2>
        <ul className="mt-3 grid gap-2 text-sm">
          <PreflightLine
            count={report.counts.blocker}
            label="must-fix problems"
            onClick={() => setMode("review")}
          />
          <PreflightLine
            count={report.counts.warning}
            label="should-fix problems"
            onClick={() => setMode("review")}
          />
        </ul>

        <div className="mt-5 border-t border-studio-line pt-4">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold">Resume data</p>
            <p className="text-sm">
              {suspend.characters} of 4,096 characters
            </p>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-studio-bg">
            <div
              className={`h-full ${suspendPercent > 85 ? "bg-studio-accent" : "bg-studio-brand"}`}
              style={{ width: `${suspendPercent}%` }}
            />
          </div>
          {/* The 4,096-character ceiling is what makes courses "keep restarting"
              when it is exceeded. Authors see the headroom before upload. */}
          <p className="studio-help">
            SCORM 1.2 guarantees only 4,096 characters for resume data. This is the worst case:
            every lesson visited and every question answered.
          </p>
          {suspend.notes.map((note) => (
            <p key={note} className="mt-1 text-sm text-studio-accent">
              {note}
            </p>
          ))}
        </div>

        {assets ? (
          <div className="mt-5 border-t border-studio-line pt-4">
            <div className="flex items-baseline justify-between">
              <p className="text-sm font-semibold">Media</p>
              <p className="text-sm">
                {assets.count === 0
                  ? "No images"
                  : `${assets.count} image${assets.count === 1 ? "" : "s"}, ${formatBytes(assets.totalBytes)}`}
              </p>
            </div>
            <p className="studio-help">
              Images travel inside the package, so learners are never left waiting on another
              website — and the course works offline.
            </p>
            {assets.missing.length > 0 ? (
              <p className="mt-1 text-sm text-studio-accent">
                {assets.missing.length} image
                {assets.missing.length === 1 ? " is" : "s are"} still referenced but the file is
                missing. Those blocks will publish empty.
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        <PublishCard
          title="SCORM 1.2"
          description="For LearnUpon and virtually every other LMS. Tracks completion, score and resume."
          action="Download SCORM package"
          busy={busy === "scorm12"}
          onClick={() => download("scorm12")}
        />
        <PublishCard
          title="Standalone web"
          description="A single self-contained HTML file. Works from a web host, a shared folder or a USB drive."
          action="Download web package"
          busy={busy === "web"}
          onClick={() => download("web")}
        />
      </section>

      <section className="mt-6 rounded-xl border border-studio-line bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold">Tracking settings</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Mark complete when"
            value={course.completion.rule}
            options={[
              { value: "allLessons", label: "Every lesson has been visited" },
              { value: "score", label: "The learner reaches the pass mark" },
              { value: "both", label: "Both" },
            ]}
            onChange={(rule) =>
              updateCourse({ completion: { ...course.completion, rule } })
            }
          />
          <NumberField
            label="Pass mark (%)"
            value={course.completion.masteryScore}
            min={0}
            max={100}
            onChange={(masteryScore) =>
              updateCourse({ completion: { ...course.completion, masteryScore } })
            }
          />
          <TextField
            label="Package identifier"
            value={course.identifier}
            onChange={(identifier) => updateCourse({ identifier })}
            help="Used in the manifest. Keep it stable so an LMS recognises a replacement upload."
          />
          <TextField
            label="Version"
            value={course.version}
            onChange={(version) => updateCourse({ version })}
          />
        </div>
      </section>

      <section className="mt-6 rounded-xl border border-dashed border-studio-line p-5 text-sm text-studio-muted">
        <h2 className="mb-2 font-semibold text-studio-ink">Test before you go live</h2>
        <ol className="ml-4 list-decimal space-y-1">
          <li>Upload the ZIP to SCORM Cloud without unzipping it first.</li>
          <li>Launch it, answer part of it, then exit half way.</li>
          <li>Relaunch and confirm it resumes exactly where you left off.</li>
          <li>Finish it and confirm the status and score arrive.</li>
          <li>Repeat in LearnUpon before replacing a live course.</li>
        </ol>
      </section>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function PreflightLine({
  count,
  label,
  onClick,
}: {
  count: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <li className="flex items-center gap-2">
      <span
        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold ${
          count === 0 ? "bg-studio-bg text-studio-muted" : "bg-studio-accent/15 text-studio-accent"
        }`}
      >
        {count}
      </span>
      <span>{label}</span>
      {count > 0 ? (
        <button
          type="button"
          className="text-sm font-semibold text-studio-brand underline underline-offset-2"
          onClick={onClick}
        >
          Review them
        </button>
      ) : null}
    </li>
  );
}

function PublishCard({
  title,
  description,
  action,
  busy,
  onClick,
}: {
  title: string;
  description: string;
  action: string;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <div className="rounded-xl border border-studio-line bg-white p-5">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-studio-muted">{description}</p>
      <button
        type="button"
        className="mt-4 w-full rounded-lg bg-studio-brand px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
        disabled={busy}
        onClick={onClick}
      >
        {busy ? "Building…" : action}
      </button>
    </div>
  );
}
