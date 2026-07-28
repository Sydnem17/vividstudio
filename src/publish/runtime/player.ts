/**
 * The published player. Bundled to a single IIFE and dropped into the package
 * as `scripts/player.js`.
 *
 * It shares the exact codec, model and tracking rules used by the authoring
 * app — the same unit-tested modules, not a reimplementation — so what the
 * preview reports and what the LMS records cannot drift apart.
 */
import type { CourseRuntime, RuntimeInteraction } from "@/runtime/model";
import { linearLessonIds } from "@/runtime/model";
import { CMI, createConnection, formatSessionTime } from "@/runtime/scorm12";
import { encodeWithBudget, restore, type RuntimeState } from "@/runtime/suspend";
import { progressOf, scoreOf, statusOf } from "@/runtime/tracking";

declare const window: Window & typeof globalThis;

const runtimeNode = document.getElementById("vs-runtime");
if (!runtimeNode) throw new Error("Vivid Studio: runtime model missing from the package.");

const runtime: CourseRuntime = JSON.parse(runtimeNode.textContent || "{}");
const scorm = createConnection(window, { trace: true });
const startedAt = Date.now();

const lessonOrder = linearLessonIds(runtime);
const lessonNodes = new Map<string, HTMLElement>();
document.querySelectorAll<HTMLElement>("[data-vs-lesson]").forEach((node) => {
  lessonNodes.set(node.dataset.vsLesson!, node);
});

let state: RuntimeState;
let currentLessonId = lessonOrder[0];

// ─── Boot ────────────────────────────────────────────────────────────────────

function boot() {
  scorm.initialize();
  state = restore(scorm.available ? scorm.get(CMI.suspendData) : localState(), runtime.fingerprint);

  if (scorm.available) {
    scorm.set(CMI.scoreMin, "0");
    const status = scorm.get(CMI.lessonStatus);
    // "not attempted" on first launch must become "incomplete", or an LMS may
    // never show the course as started.
    if (!status || status === "not attempted" || status === "") {
      scorm.set(CMI.lessonStatus, "incomplete");
    }
  }

  restoreAnswers();
  bindNavigation();
  bindInteractions();
  bindFlipCards();
  bindReflections();
  bindExit();

  const resumeIndex = Math.min(state.cursor, lessonOrder.length - 1);
  showLesson(lessonOrder[resumeIndex] ?? lessonOrder[0], { announce: false, record: true });
}

/** Standalone HTML (no LMS) still resumes, via localStorage. */
function localState(): string | null {
  try {
    return window.localStorage.getItem(`vs:${runtime.fingerprint}`);
  } catch {
    return null;
  }
}

// ─── Navigation ──────────────────────────────────────────────────────────────

function showLesson(lessonId: string, options: { announce?: boolean; record?: boolean } = {}) {
  const target = lessonNodes.get(lessonId);
  if (!target) return;

  lessonNodes.forEach((node) => {
    node.hidden = true;
  });
  summaryNode()?.setAttribute("hidden", "");
  target.hidden = false;
  currentLessonId = lessonId;

  const index = lessonOrder.indexOf(lessonId);
  if (options.record !== false && index >= 0 && !state.visited.includes(index)) {
    state.visited.push(index);
  }
  if (index >= 0) state.cursor = index;

  updateChrome();
  save();

  target.focus();
  if (options.announce !== false) {
    announce(`${target.querySelector(".vs-lesson__title")?.textContent ?? "Lesson"} loaded.`);
  }
}

function bindNavigation() {
  document.querySelector("[data-vs-next]")?.addEventListener("click", () => {
    const index = lessonOrder.indexOf(currentLessonId);
    if (index < 0 || index >= lessonOrder.length - 1) return showSummary();
    showLesson(lessonOrder[index + 1]);
  });

  document.querySelector("[data-vs-prev]")?.addEventListener("click", () => {
    const index = lessonOrder.indexOf(currentLessonId);
    if (index > 0) showLesson(lessonOrder[index - 1]);
  });

  document.querySelectorAll<HTMLElement>("[data-vs-goto]").forEach((node) => {
    node.addEventListener("click", () => showLesson(node.dataset.vsGoto!));
  });

  document.querySelector("[data-vs-restart]")?.addEventListener("click", () => {
    showLesson(lessonOrder[0]);
  });
}

function summaryNode() {
  return document.querySelector<HTMLElement>("[data-vs-summary]");
}

function showSummary() {
  const summary = summaryNode();
  if (!summary) return;
  lessonNodes.forEach((node) => {
    node.hidden = true;
  });

  const score = scoreOf(runtime, state);
  const progress = progressOf(runtime, state);
  const status = statusOf(runtime, state);
  const body = summary.querySelector("[data-vs-summary-body]");

  if (body) {
    const lines: string[] = [];
    lines.push(
      `<p>You have worked through ${progress.visitedCount} of ${progress.lessonCount} lessons.</p>`,
    );
    if (score.percent !== undefined) {
      lines.push(
        `<p><strong>Your score: ${score.percent}%</strong> (${score.raw} of ${score.max} points). ` +
          `${score.percent >= runtime.completion.masteryScore ? "That meets the pass mark." : `The pass mark is ${runtime.completion.masteryScore}%.`}</p>`,
      );
    }
    const buckets = Object.keys(state.scores);
    if (buckets.length > 0) {
      lines.push(
        `<ul class="vs-summary__scores">${buckets
          .map((key) => `<li><strong>${escapeHtml(key)}:</strong> ${state.scores[key]}</li>`)
          .join("")}</ul>`,
      );
    }
    lines.push(`<p>Recorded status: <strong>${status}</strong>.</p>`);
    body.innerHTML = lines.join("");
  }

  summary.hidden = false;
  summary.focus?.();
  save();
}

function updateChrome() {
  const progress = progressOf(runtime, state);
  const fill = document.querySelector<HTMLElement>("[data-vs-progress-fill]");
  const label = document.querySelector<HTMLElement>("[data-vs-progress-label]");
  const index = lessonOrder.indexOf(currentLessonId);

  if (fill) fill.style.width = `${progress.percentVisited}%`;
  if (label) label.textContent = `Lesson ${index + 1} of ${lessonOrder.length}`;

  document.querySelectorAll<HTMLElement>("[data-vs-goto]").forEach((node) => {
    node.setAttribute("aria-current", node.dataset.vsGoto === currentLessonId ? "true" : "false");
  });
  document.querySelectorAll<HTMLElement>("[data-vs-lesson-status]").forEach((node) => {
    const lessonIndex = lessonOrder.indexOf(node.dataset.vsLessonStatus!);
    node.dataset.vsVisited = state.visited.includes(lessonIndex) ? "1" : "0";
  });

  const prev = document.querySelector<HTMLButtonElement>("[data-vs-prev]");
  if (prev) prev.disabled = index <= 0;
  const next = document.querySelector<HTMLButtonElement>("[data-vs-next]");
  if (next) next.textContent = index >= lessonOrder.length - 1 ? "Finish" : "Next";
}

// ─── Interactions ────────────────────────────────────────────────────────────

function interactionFor(node: HTMLElement): { index: number; spec: RuntimeInteraction } | null {
  const index = Number(node.dataset.vsInteraction);
  if (!Number.isFinite(index)) return null;
  const spec = runtime.interactions[index];
  return spec ? { index, spec } : null;
}

function bindInteractions() {
  document.querySelectorAll<HTMLElement>('[data-vs-type="mcq"]').forEach(bindMcq);
  document.querySelectorAll<HTMLElement>('[data-vs-type="scenario"]').forEach(bindScenario);
}

function bindMcq(node: HTMLElement) {
  const found = interactionFor(node);
  if (!found) return;
  const { index, spec } = found;

  const submit = node.querySelector<HTMLButtonElement>("[data-vs-submit]");
  const retry = node.querySelector<HTMLButtonElement>("[data-vs-retry]");
  const feedback = node.querySelector<HTMLElement>("[data-vs-feedback]");
  const inputs = Array.from(node.querySelectorAll<HTMLInputElement>("[data-vs-option]"));

  const grade = () => {
    const mask = inputs.reduce(
      (acc, input, position) => (input.checked ? acc | (1 << position) : acc),
      0,
    );
    if (mask === 0) {
      announce("Select an answer before checking.");
      submit?.focus();
      return;
    }

    const previous = state.answers[index];
    const attempts = (previous?.attempts ?? 0) + 1;
    const correct = mask === spec.correctMask;
    state.answers[index] = { mask, attempts, correct };

    revealMcqFeedback(node, mask, spec);
    const exhausted = attempts >= spec.attempts || correct;

    if (feedback) {
      feedback.hidden = false;
      feedback.dataset.vsTone = correct ? "correct" : "incorrect";
      feedback.innerHTML = correct
        ? "<p class='vs-feedback__title'>That's right.</p>"
        : exhausted
          ? "<p class='vs-feedback__title'>Not quite.</p><p>Read the feedback against each option before moving on.</p>"
          : `<p class='vs-feedback__title'>Not quite.</p><p>You have ${spec.attempts - attempts} attempt${spec.attempts - attempts === 1 ? "" : "s"} left.</p>`;
    }

    inputs.forEach((input) => {
      input.disabled = exhausted;
    });
    if (submit) submit.hidden = true;
    if (retry) retry.hidden = exhausted;

    save();
  };

  submit?.addEventListener("click", grade);

  retry?.addEventListener("click", () => {
    inputs.forEach((input) => {
      input.checked = false;
      input.disabled = false;
    });
    node.querySelectorAll<HTMLElement>("[data-vs-option-feedback]").forEach((el) => {
      el.hidden = true;
    });
    if (feedback) feedback.hidden = true;
    if (submit) submit.hidden = false;
    retry.hidden = true;
    inputs[0]?.focus();
  });
}

function revealMcqFeedback(node: HTMLElement, mask: number, spec: RuntimeInteraction) {
  node.querySelectorAll<HTMLElement>("[data-vs-option-feedback]").forEach((el) => {
    const position = Number(el.dataset.vsOptionFeedback);
    const selected = (mask & (1 << position)) !== 0;
    const isCorrect = (spec.correctMask & (1 << position)) !== 0;
    // Show feedback for what they chose, plus the correct options they missed.
    el.hidden = !(selected || isCorrect);
  });
}

function bindScenario(node: HTMLElement) {
  const found = interactionFor(node);
  if (!found) return;
  const { index, spec } = found;

  const choices = Array.from(node.querySelectorAll<HTMLButtonElement>("[data-vs-choice]"));
  const retry = node.querySelector<HTMLButtonElement>("[data-vs-retry]");
  const feedback = node.querySelector<HTMLElement>("[data-vs-feedback]");

  const reset = () => {
    choices.forEach((button) => {
      button.disabled = false;
      button.setAttribute("aria-pressed", "false");
    });
    node.querySelectorAll<HTMLElement>("[data-vs-choice-outcome]").forEach((el) => {
      el.hidden = true;
    });
    if (feedback) feedback.hidden = true;
    if (retry) retry.hidden = true;
  };

  choices.forEach((button, position) => {
    button.addEventListener("click", () => {
      const previous = state.answers[index];
      const attempts = (previous?.attempts ?? 0) + 1;
      const best = (spec.correctMask & (1 << position)) !== 0;
      state.answers[index] = { mask: 1 << position, attempts, correct: best };

      // A named bucket accumulates across decisions, so later consequences can
      // reflect the pattern of choices rather than one isolated answer.
      if (spec.scoreKey && spec.scoreDeltas) {
        const delta = spec.scoreDeltas[position] ?? 0;
        const undo = previous ? (spec.scoreDeltas[maskToIndex(previous.mask)] ?? 0) : 0;
        state.scores[spec.scoreKey] = (state.scores[spec.scoreKey] ?? 0) - undo + delta;
      }

      choices.forEach((other, otherPosition) => {
        other.disabled = true;
        other.setAttribute("aria-pressed", String(otherPosition === position));
      });
      const outcome = node.querySelector<HTMLElement>(`[data-vs-choice-outcome="${position}"]`);
      if (outcome) outcome.hidden = false;

      const destination = button.dataset.vsDestination;
      if (feedback) {
        feedback.hidden = false;
        feedback.dataset.vsTone = best ? "correct" : "incorrect";
        feedback.innerHTML = destination
          ? "<p>Read the outcome, then continue when you are ready.</p>"
          : "<p>Read the outcome, then continue.</p>";
      }
      if (retry && spec.allowRetry) retry.hidden = false;

      announce(outcome?.textContent?.trim().slice(0, 240) ?? "Outcome shown.");
      save();

      if (destination && lessonNodes.has(destination)) {
        const jump = document.createElement("button");
        jump.type = "button";
        jump.className = "vs-button";
        jump.textContent = "Continue";
        jump.addEventListener("click", () => showLesson(destination));
        feedback?.appendChild(jump);
      }
    });
  });

  retry?.addEventListener("click", () => {
    reset();
    choices[0]?.focus();
  });
}

function maskToIndex(mask: number): number {
  return Math.round(Math.log2(mask));
}

function bindFlipCards() {
  document.querySelectorAll<HTMLButtonElement>("[data-vs-flip-toggle]").forEach((button) => {
    const card = button.closest<HTMLElement>("[data-vs-flip]");
    if (!card) return;
    const front = card.querySelector<HTMLElement>('[data-vs-face="front"]');
    const back = card.querySelector<HTMLElement>('[data-vs-face="back"]');

    button.addEventListener("click", () => {
      const showingBack = button.getAttribute("aria-expanded") === "true";
      if (front) front.hidden = !showingBack;
      if (back) back.hidden = showingBack;
      button.setAttribute("aria-expanded", String(!showingBack));
      button.textContent = showingBack
        ? (button.dataset.vsLabelFront ?? "Show the answer")
        : (button.dataset.vsLabelBack ?? "Show the prompt");
    });
  });
}

/** Reflections are private: kept on the device, never sent to the LMS. */
function bindReflections() {
  document.querySelectorAll<HTMLElement>("[data-vs-reflection]").forEach((node) => {
    const id = node.dataset.vsReflection!;
    const input = node.querySelector<HTMLTextAreaElement>("textarea");
    if (!input) return;
    const key = `vs:reflect:${runtime.fingerprint}:${id}`;
    try {
      input.value = window.localStorage.getItem(key) ?? "";
    } catch {
      /* storage unavailable; the field still works for this session */
    }
    input.addEventListener("input", () => {
      try {
        window.localStorage.setItem(key, input.value);
      } catch {
        /* ignore */
      }
    });
  });
}

function restoreAnswers() {
  runtime.interactions.forEach((spec, index) => {
    const answer = state.answers[index];
    if (!answer) return;
    const node = document.querySelector<HTMLElement>(`[data-vs-interaction="${index}"]`);
    if (!node) return;

    if (spec.type === "mcq") {
      const inputs = Array.from(node.querySelectorAll<HTMLInputElement>("[data-vs-option]"));
      inputs.forEach((input, position) => {
        input.checked = (answer.mask & (1 << position)) !== 0;
        input.disabled = answer.correct || answer.attempts >= spec.attempts;
      });
      if (answer.mask !== 0) {
        revealMcqFeedback(node, answer.mask, spec);
        const submit = node.querySelector<HTMLButtonElement>("[data-vs-submit]");
        if (submit) submit.hidden = answer.correct || answer.attempts >= spec.attempts;
        const retry = node.querySelector<HTMLButtonElement>("[data-vs-retry]");
        if (retry) retry.hidden = !(answer.attempts >= spec.attempts && !answer.correct);
      }
    } else {
      const position = maskToIndex(answer.mask);
      node.querySelectorAll<HTMLButtonElement>("[data-vs-choice]").forEach((button, index2) => {
        button.disabled = true;
        button.setAttribute("aria-pressed", String(index2 === position));
      });
      const outcome = node.querySelector<HTMLElement>(`[data-vs-choice-outcome="${position}"]`);
      if (outcome) outcome.hidden = false;
    }
  });
}

// ─── Persistence ─────────────────────────────────────────────────────────────

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function save() {
  updateChrome();
  if (saveTimer) clearTimeout(saveTimer);
  // Batch rapid interactions into one commit; LMS round-trips are expensive.
  saveTimer = setTimeout(commitNow, 400);
}

function commitNow() {
  const encoded = encodeWithBudget(state, runtime.suspendBudget);
  const score = scoreOf(runtime, state);
  const status = statusOf(runtime, state);

  if (!scorm.available) {
    try {
      window.localStorage.setItem(`vs:${runtime.fingerprint}`, encoded.data);
    } catch {
      /* ignore */
    }
    return;
  }

  scorm.set(CMI.suspendData, encoded.data);
  scorm.set(CMI.lessonLocation, String(state.cursor));
  if (score.percent !== undefined) {
    scorm.set(CMI.scoreRaw, String(score.percent));
    scorm.set(CMI.scoreMax, "100");
  }
  scorm.set(CMI.lessonStatus, status);
  scorm.commit();
}

function bindExit() {
  const finish = () => {
    if (saveTimer) clearTimeout(saveTimer);
    commitNow();
    if (scorm.available) {
      scorm.set(CMI.sessionTime, formatSessionTime(Date.now() - startedAt));
      // "suspend" so the LMS offers a resume rather than a fresh attempt.
      scorm.set(CMI.exit, statusOf(runtime, state) === "incomplete" ? "suspend" : "");
      scorm.commit();
      scorm.finish();
    }
  };
  window.addEventListener("pagehide", finish);
  window.addEventListener("beforeunload", finish);
}

function announce(message: string) {
  const region = document.querySelector<HTMLElement>("[data-vs-announce]");
  if (!region) return;
  region.textContent = "";
  window.setTimeout(() => {
    region.textContent = message;
  }, 60);
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
