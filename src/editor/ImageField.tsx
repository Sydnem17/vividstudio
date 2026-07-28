"use client";

import { useId, useRef, useState } from "react";
import { assetIdOf, assetRef, isAssetRef } from "@/renderer/assets";
import { useEditor } from "./store";

export interface ImageValue {
  src: string;
  naturalWidth?: number;
  naturalHeight?: number;
}

/**
 * Upload, drag-and-drop or paste a URL.
 *
 * The intrinsic size is measured in the browser before upload so the published
 * markup can reserve the space, and the alt-text decision is surfaced by the
 * caller immediately afterwards — ATAG Part B asks a tool to prompt for the
 * accessible choice at the point the author makes it, not at publish time.
 */
export function ImageField({
  label,
  value,
  onChange,
  help,
}: {
  label: string;
  value: ImageValue;
  onChange: (value: ImageValue) => void;
  help?: string;
}) {
  const courseId = useEditor((state) => state.course.id);
  const inputId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function upload(file: File) {
    setError(null);
    setBusy(true);
    try {
      const size = await measure(file);
      const form = new FormData();
      form.set("file", file);
      form.set("width", String(size.width));
      form.set("height", String(size.height));

      const response = await fetch(`/api/courses/${courseId}/assets`, {
        method: "POST",
        body: form,
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.error ?? "That image could not be uploaded.");
        return;
      }
      onChange({
        src: assetRef(body.id),
        naturalWidth: body.width || undefined,
        naturalHeight: body.height || undefined,
      });
    } catch {
      setError("That image could not be uploaded. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const preview = value.src
    ? isAssetRef(value.src)
      ? `/api/courses/${courseId}/assets/${assetIdOf(value.src)}`
      : value.src
    : null;

  return (
    <div>
      <span className="studio-label">{label}</span>

      {preview ? (
        <div className="rounded-lg border border-studio-line p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt=""
            className="max-h-40 w-full rounded object-contain"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="truncate text-xs text-studio-muted">
              {value.naturalWidth && value.naturalHeight
                ? `${value.naturalWidth} × ${value.naturalHeight}`
                : "External image"}
            </span>
            <button
              type="button"
              className="rounded px-2 py-1 text-xs font-semibold text-studio-muted hover:text-studio-accent"
              onClick={() => onChange({ src: "" })}
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`rounded-lg border-2 border-dashed p-4 text-center ${
            dragging ? "border-studio-brand bg-white" : "border-studio-line"
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const file = event.dataTransfer.files?.[0];
            if (file) void upload(file);
          }}
        >
          <label
            className="cursor-pointer text-sm font-semibold text-studio-brand"
            htmlFor={inputId}
          >
            {busy ? "Uploading…" : "Choose an image"}
          </label>
          <input
            ref={fileInput}
            id={inputId}
            type="file"
            className="sr-only"
            accept="image/png,image/jpeg,image/webp,image/gif"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
          <p className="studio-help mt-1">or drag one here — PNG, JPEG, WebP or GIF, up to 5 MB</p>
        </div>
      )}

      {error ? (
        <p className="mt-2 text-sm text-studio-accent" role="alert">
          {error}
        </p>
      ) : null}

      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-studio-muted">Use an external URL</summary>
        <input
          className="studio-field mt-2"
          type="url"
          value={isAssetRef(value.src) ? "" : value.src}
          placeholder="https://…"
          aria-label={`${label} URL`}
          onChange={(event) => onChange({ src: event.target.value })}
        />
        <p className="studio-help">
          External images are fetched by the learner&apos;s browser, so they will not work offline
          and may be blocked inside an LMS. Uploading is safer.
        </p>
      </details>

      {help ? <p className="studio-help">{help}</p> : null}
    </div>
  );
}

/** Reads the intrinsic size without uploading anything first. */
function measure(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      resolve({ width: 0, height: 0 });
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });
}
