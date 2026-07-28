"use client";

import { useMemo } from "react";
import { runPreflight, type Category, type Finding, type Severity } from "@/publish/preflight";
import { useEditor } from "./store";

const SEVERITY_LABEL: Record<Severity, string> = {
  blocker: "Must fix",
  warning: "Should fix",
  advice: "Worth considering",
};

const CATEGORY_LABEL: Record<Category, string> = {
  accessibility: "Accessibility",
  assessment: "Assessment",
  structure: "Structure",
  clarity: "Clarity",
};

const SEVERITY_ORDER: Severity[] = ["blocker", "warning", "advice"];

/**
 * Review runs the same preflight the publish step runs, but continuously and in
 * context — so accessibility and assessment quality are things an author fixes
 * while writing, rather than a report they meet five minutes before a deadline.
 */
export function ReviewPanel() {
  const course = useEditor((state) => state.course);
  const selectLesson = useEditor((state) => state.selectLesson);
  const selectBlock = useEditor((state) => state.selectBlock);
  const setMode = useEditor((state) => state.setMode);

  const report = useMemo(() => runPreflight(course), [course]);

  const grouped = SEVERITY_ORDER.map((severity) => ({
    severity,
    findings: report.findings.filter((finding) => finding.severity === severity),
  })).filter((group) => group.findings.length > 0);

  return (
    <div className="mx-auto max-w-3xl px-8 py-8">
      <h1 className="text-2xl font-semibold">Review</h1>
      <p className="mt-1 max-w-prose text-sm text-studio-muted">
        Checked against WCAG 2.2 AA for the learner output, and against the assessment problems
        that make questions easy to pass without understanding them.
      </p>

      <div className="mt-6 grid grid-cols-3 gap-3">
        {SEVERITY_ORDER.map((severity) => (
          <div key={severity} className="rounded-xl border border-studio-line bg-white p-4">
            <p className="text-2xl font-semibold">{report.counts[severity]}</p>
            <p className="text-xs text-studio-muted">{SEVERITY_LABEL[severity]}</p>
          </div>
        ))}
      </div>

      {report.findings.length === 0 ? (
        <p className="mt-8 rounded-xl border border-studio-line bg-white p-6 text-sm">
          Nothing to flag. Preflight found no accessibility, assessment or structural problems.
        </p>
      ) : null}

      {grouped.map((group) => (
        <section key={group.severity} className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-studio-muted">
            {SEVERITY_LABEL[group.severity]}
          </h2>
          <ul className="grid gap-3">
            {group.findings.map((finding) => (
              <li
                key={finding.id}
                className="rounded-xl border border-studio-line bg-white p-4"
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="rounded bg-studio-bg px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-studio-muted">
                    {CATEGORY_LABEL[finding.category]}
                  </span>
                </div>
                <p className="text-sm font-medium">{finding.message}</p>
                {/* ATAG Part B: name the problem *and* how to repair it. */}
                <p className="mt-1 text-sm text-studio-muted">{finding.repair}</p>
                {finding.lessonId ? (
                  <button
                    type="button"
                    className="mt-2 text-sm font-semibold text-studio-brand underline underline-offset-2"
                    onClick={() => {
                      selectLesson(finding.lessonId!);
                      if (finding.blockId) selectBlock(finding.blockId);
                      setMode("build");
                    }}
                  >
                    Go to it
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export type { Finding };
