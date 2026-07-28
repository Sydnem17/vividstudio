"use client";

import { useEffect, useState } from "react";
import type { Course } from "@/schema/course";
import { Canvas } from "./Canvas";
import { Inspector } from "./Inspector";
import { Outline } from "./Outline";
import { OutcomesPanel } from "./OutcomesPanel";
import { PreviewPanel } from "./PreviewPanel";
import { PublishPanel } from "./PublishPanel";
import { ReviewPanel } from "./ReviewPanel";
import { TopBar } from "./TopBar";
import { initialiseEditor, useEditor } from "./store";
import { useAutosave, useUnsavedGuard } from "./useAutosave";

/**
 * One workspace, four depths — not four modes. Build is the everyday view;
 * Preview, Review and Publish are the same project seen through the next stage
 * of the workflow, never a different product.
 */
export function Studio({ initialCourse }: { initialCourse: Course }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    initialiseEditor(initialCourse);
    setReady(true);
  }, [initialCourse]);

  if (!ready) return <BootScreen />;
  return <Workspace />;
}

function BootScreen() {
  return (
    <div className="grid h-screen place-items-center text-sm text-studio-muted">
      Opening the project…
    </div>
  );
}

function Workspace() {
  const mode = useEditor((state) => state.mode);
  const course = useEditor((state) => state.course);
  useAutosave();
  useUnsavedGuard();

  if (!course) return <BootScreen />;

  return (
    <div className="flex h-screen flex-col">
      <TopBar />
      <div className="min-h-0 flex-1">
        {mode === "build" ? <BuildLayout /> : null}
        {mode === "preview" ? <PreviewPanel /> : null}
        {mode === "review" ? (
          <div className="h-full overflow-y-auto">
            <ReviewPanel />
          </div>
        ) : null}
        {mode === "publish" ? (
          <div className="h-full overflow-y-auto">
            <PublishPanel />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function BuildLayout() {
  return (
    <div className="grid h-full grid-cols-[minmax(220px,260px)_1fr_minmax(300px,340px)]">
      <div className="min-h-0 overflow-hidden border-r border-studio-line bg-studio-bg">
        <div className="flex h-full flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <Outline />
          </div>
          <OutcomesPanel />
        </div>
      </div>

      <div className="min-h-0 overflow-y-auto bg-white">
        <Canvas />
      </div>

      <div className="min-h-0 overflow-hidden border-l border-studio-line bg-studio-panel">
        <Inspector />
      </div>
    </div>
  );
}
