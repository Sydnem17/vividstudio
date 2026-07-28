import type { Theme } from "@/schema/course";

/**
 * The learner stylesheet, generated from the course design tokens. It is
 * inlined into published output and injected into the editor canvas, so the
 * canvas is a true preview rather than an approximation.
 *
 * Accessibility defaults that are not negotiable live here rather than in
 * component markup: visible focus (2.4.7) that is not obscured (2.4.11),
 * 24×24 minimum targets (2.5.8), reflow to 320px, and reduced-motion support.
 */
export function learnerCss(theme: Theme): string {
  return `
:root {
  --vs-brand: ${theme.brand};
  --vs-brand-contrast: ${theme.brandContrast};
  --vs-accent: ${theme.accent};
  --vs-ink: ${theme.ink};
  --vs-ink-muted: color-mix(in srgb, ${theme.ink} 68%, ${theme.surface});
  --vs-surface: ${theme.surface};
  --vs-muted: ${theme.muted};
  --vs-line: color-mix(in srgb, ${theme.ink} 14%, ${theme.surface});
  --vs-radius: ${theme.radius}px;
  --vs-measure: ${theme.contentWidth}px;
  --vs-font-heading: ${theme.fontHeading};
  --vs-font-body: ${theme.fontBody};
}

*, *::before, *::after { box-sizing: border-box; }

.vs-app {
  font-family: var(--vs-font-body);
  color: var(--vs-ink);
  background: var(--vs-surface);
  line-height: 1.65;
  font-size: 1.0625rem;
}

.vs-app :is(h1, h2, h3, h4) {
  font-family: var(--vs-font-heading);
  line-height: 1.25;
  text-wrap: balance;
  margin: 0 0 0.5em;
}

/* Focus is visible everywhere, with an offset so it is never clipped or
   obscured by an adjacent element (WCAG 2.2 SC 2.4.11). */
.vs-app :focus-visible {
  outline: 3px solid var(--vs-accent);
  outline-offset: 3px;
  border-radius: 4px;
}

.vs-sr-only {
  position: absolute;
  width: 1px; height: 1px;
  padding: 0; margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.vs-skip {
  position: absolute;
  left: -9999px;
  top: 0.5rem;
  z-index: 20;
  background: var(--vs-brand);
  color: var(--vs-brand-contrast);
  padding: 0.75rem 1rem;
  border-radius: var(--vs-radius);
}
.vs-skip:focus { left: 0.5rem; }

/* ── Chrome ─────────────────────────────────────────────────────────────── */

.vs-topbar {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.875rem 1.5rem;
  border-bottom: 1px solid var(--vs-line);
  background: var(--vs-surface);
  position: sticky;
  top: 0;
  z-index: 10;
}
.vs-topbar__title { margin: 0; font-weight: 600; font-family: var(--vs-font-heading); }

.vs-progress { display: flex; align-items: center; gap: 0.75rem; min-width: 12rem; }
.vs-progress__track {
  flex: 1;
  height: 6px;
  background: var(--vs-muted);
  border-radius: 999px;
  overflow: hidden;
}
.vs-progress__fill { height: 100%; background: var(--vs-brand); transition: width 240ms ease; }
.vs-progress__label { margin: 0; font-size: 0.8125rem; color: var(--vs-ink-muted); white-space: nowrap; }

.vs-layout {
  display: grid;
  grid-template-columns: minmax(200px, 260px) 1fr;
  align-items: start;
  gap: 2rem;
  max-width: 1180px;
  margin: 0 auto;
  padding: 1.5rem;
}

.vs-contents { position: sticky; top: 5rem; }
.vs-contents__title { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--vs-ink-muted); }
.vs-contents__section + .vs-contents__section { margin-top: 1.25rem; }
.vs-contents__section-title { margin: 0 0 0.25rem; font-size: 0.8125rem; font-weight: 600; }
.vs-contents__list { list-style: none; margin: 0; padding: 0; }
.vs-contents__link {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 24px;
  padding: 0.4rem 0.5rem;
  border: 0;
  border-radius: 6px;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 0.9375rem;
  text-align: left;
  cursor: pointer;
}
.vs-contents__link:hover { background: var(--vs-muted); }
.vs-contents__link[aria-current="true"] { background: var(--vs-muted); font-weight: 600; }
.vs-contents__status {
  flex: none;
  width: 10px; height: 10px;
  border-radius: 999px;
  border: 2px solid var(--vs-line);
}
.vs-contents__status[data-vs-visited="1"] { background: var(--vs-brand); border-color: var(--vs-brand); }

.vs-main { max-width: var(--vs-measure); }
.vs-lesson:focus { outline: none; }
.vs-lesson__title { font-size: clamp(1.5rem, 1.2rem + 1.2vw, 2rem); }
.vs-block + .vs-block { margin-top: 1.25rem; }

.vs-nav {
  display: flex;
  gap: 0.75rem;
  justify-content: space-between;
  margin-top: 2.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--vs-line);
}

/* ── Controls ───────────────────────────────────────────────────────────── */

.vs-button {
  /* 2.5.8 Target Size (Minimum): comfortably above 24×24. */
  min-height: 44px;
  min-width: 44px;
  padding: 0.625rem 1.125rem;
  border: 1px solid transparent;
  border-radius: var(--vs-radius);
  background: var(--vs-brand);
  color: var(--vs-brand-contrast);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.vs-button:hover { filter: brightness(1.08); }
.vs-button[disabled] { opacity: 0.5; cursor: not-allowed; }
.vs-button--quiet {
  background: transparent;
  color: var(--vs-ink);
  border-color: var(--vs-line);
}
.vs-button--quiet:hover { background: var(--vs-muted); filter: none; }

/* ── Content blocks ─────────────────────────────────────────────────────── */

.vs-text p, .vs-list, .vs-callout__body p { margin: 0 0 0.85em; }
.vs-text p:last-child { margin-bottom: 0; }
/* List markers are stated explicitly rather than inherited: an LMS theme (or
   the editor's own CSS reset) will otherwise strip them from the content. */
.vs-list, .vs-keypoints ul { padding-left: 1.35rem; }
ul.vs-list, .vs-keypoints ul { list-style: disc outside; }
ol.vs-list { list-style: decimal outside; }
.vs-list li + li, .vs-keypoints li + li { margin-top: 0.35em; }
.vs-divider { border: 0; border-top: 1px solid var(--vs-line); margin: 2rem 0; }

.vs-image { max-width: 100%; height: auto; border-radius: var(--vs-radius); display: block; }
.vs-image--inline { max-width: 320px; }
.vs-figure { margin: 0; }
.vs-figure figcaption { font-size: 0.875rem; color: var(--vs-ink-muted); margin-top: 0.5rem; }
.vs-longdesc { margin-top: 0.5rem; font-size: 0.9375rem; }

.vs-callout {
  border-left: 4px solid var(--vs-brand);
  background: var(--vs-muted);
  padding: 1rem 1.25rem;
  border-radius: var(--vs-radius);
}
.vs-callout--important { border-left-color: var(--vs-accent); }
.vs-callout--warning { border-left-color: #b3261e; }
.vs-callout--tip { border-left-color: #2f6f3e; }
.vs-callout__title { margin: 0 0 0.35rem; font-weight: 700; }
/* Tone is also carried by the label, never by colour alone (SC 1.4.1). */
.vs-callout__body p:last-child { margin-bottom: 0; }

.vs-keypoints {
  border: 1px solid var(--vs-line);
  border-radius: var(--vs-radius);
  padding: 1.25rem 1.5rem;
}
.vs-keypoints__title { font-size: 1rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--vs-ink-muted); }
.vs-keypoints ul { margin: 0; }

.vs-steps__list { counter-reset: vs-step; list-style: none; margin: 0; padding: 0; }
.vs-steps__step {
  counter-increment: vs-step;
  position: relative;
  padding-left: 3rem;
  padding-bottom: 1.5rem;
  border-left: 2px solid var(--vs-line);
  margin-left: 1rem;
}
.vs-steps__step:last-child { border-left-color: transparent; padding-bottom: 0; }
.vs-steps__step::before {
  content: counter(vs-step);
  position: absolute;
  left: -1.05rem;
  top: 0;
  width: 2rem; height: 2rem;
  display: grid; place-items: center;
  border-radius: 999px;
  background: var(--vs-brand);
  color: var(--vs-brand-contrast);
  font-weight: 700;
  font-size: 0.875rem;
}
.vs-steps__step-title { margin: 0.2rem 0 0.4rem; font-size: 1.0625rem; }

.vs-accordion__item {
  border: 1px solid var(--vs-line);
  border-radius: var(--vs-radius);
  margin-bottom: 0.5rem;
  background: var(--vs-surface);
}
.vs-accordion__item summary {
  cursor: pointer;
  padding: 0.75rem 1rem;
  min-height: 44px;
  display: flex;
  align-items: center;
  font-weight: 600;
  border-radius: var(--vs-radius);
}
.vs-accordion__detail { padding: 0 1rem 1rem; }

.vs-flip {
  border: 1px solid var(--vs-line);
  border-radius: var(--vs-radius);
  padding: 1.25rem;
  display: grid;
  gap: 1rem;
  justify-items: start;
}
.vs-flip__face { min-height: 3rem; }

/* ── Questions and decisions ────────────────────────────────────────────── */

.vs-question, .vs-scenario {
  border: 1px solid var(--vs-line);
  border-radius: var(--vs-radius);
  padding: 1.5rem;
  background: var(--vs-surface);
}
.vs-question__set { border: 0; margin: 0; padding: 0; }
.vs-question__stem { font-weight: 600; font-size: 1.0625rem; padding: 0; margin-bottom: 0.25rem; }
.vs-hint { font-size: 0.875rem; color: var(--vs-ink-muted); margin: 0 0 0.75rem; }

.vs-options { list-style: none; margin: 0 0 1.25rem; padding: 0; display: grid; gap: 0.5rem; }
.vs-options__item {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.75rem;
  align-items: start;
  padding: 0.75rem 1rem;
  border: 1px solid var(--vs-line);
  border-radius: var(--vs-radius);
}
.vs-options__item:has(input:checked) { border-color: var(--vs-brand); background: var(--vs-muted); }
.vs-options__item input { width: 1.15rem; height: 1.15rem; margin-top: 0.25rem; accent-color: var(--vs-brand); }
.vs-options__item label { cursor: pointer; }
.vs-options__feedback {
  grid-column: 1 / -1;
  font-size: 0.9375rem;
  padding-top: 0.5rem;
  border-top: 1px dashed var(--vs-line);
}
/* Correctness is conveyed by the feedback text and an icon, not colour alone. */
.vs-options__feedback::before {
  content: "Not this one — ";
  font-weight: 700;
}
.vs-options__feedback[data-vs-correct="1"]::before { content: "Correct — "; }

.vs-question__actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }

.vs-feedback {
  margin-top: 1rem;
  padding: 0.875rem 1rem;
  border-radius: var(--vs-radius);
  background: var(--vs-muted);
  border-left: 4px solid var(--vs-brand);
}
.vs-feedback[data-vs-tone="incorrect"] { border-left-color: var(--vs-accent); }
.vs-feedback p { margin: 0 0 0.5em; }
.vs-feedback p:last-child { margin-bottom: 0; }
.vs-feedback__title { font-weight: 700; }

.vs-scenario__situation { margin-bottom: 1rem; }
.vs-scenario__prompt { font-size: 1.0625rem; }
.vs-choices { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.vs-choice {
  display: block;
  width: 100%;
  min-height: 44px;
  text-align: left;
  padding: 0.875rem 1rem;
  border: 1px solid var(--vs-line);
  border-radius: var(--vs-radius);
  background: var(--vs-surface);
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.vs-choice:hover:not([disabled]) { border-color: var(--vs-brand); background: var(--vs-muted); }
.vs-choice[aria-pressed="true"] { border-color: var(--vs-brand); border-width: 2px; background: var(--vs-muted); font-weight: 600; }
.vs-choice[disabled] { cursor: default; opacity: 0.72; }
.vs-choice__outcome {
  margin-top: 0.5rem;
  padding: 0.875rem 1rem;
  background: var(--vs-muted);
  border-radius: var(--vs-radius);
}
.vs-choice__why { margin-top: 0.75rem; }
.vs-choice__why-label { font-weight: 700; margin: 0 0 0.25rem; }

.vs-reflection { display: grid; gap: 0.5rem; }
.vs-reflection__prompt { font-weight: 600; }
.vs-reflection__input {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid var(--vs-line);
  border-radius: var(--vs-radius);
  font: inherit;
  resize: vertical;
}

.vs-summary__scores { list-style: none; padding: 0; display: grid; gap: 0.5rem; }

/* ── Responsive reflow ──────────────────────────────────────────────────── */

@media (max-width: 860px) {
  .vs-layout { grid-template-columns: 1fr; }
  .vs-contents { position: static; border-bottom: 1px solid var(--vs-line); padding-bottom: 1rem; }
}

@media (prefers-reduced-motion: reduce) {
  .vs-app *, .vs-app *::before, .vs-app *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}

/* ── Print / PDF ────────────────────────────────────────────────────────── */

@media print {
  .vs-topbar, .vs-contents, .vs-nav, .vs-skip, .vs-question__actions { display: none !important; }
  .vs-layout { display: block; padding: 0; }
  .vs-main { max-width: none; }
  /* Everything is revealed on paper: hidden lessons, feedback and detail. */
  .vs-app [hidden] { display: revert !important; }
  .vs-lesson { break-before: page; }
  .vs-lesson:first-of-type { break-before: auto; }
  .vs-question, .vs-scenario, .vs-keypoints, .vs-callout { break-inside: avoid; }
  .vs-accordion__detail { display: block !important; }
  a[href^="http"]::after { content: " (" attr(href) ")"; font-size: 0.85em; word-break: break-all; }
}
`.trim();
}
