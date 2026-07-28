# Vivid Studio

A learning-led eLearning authoring tool.

> **Simple by default. Powerful on demand. Learning-led throughout.**

Vivid Studio is not clean because it offers fewer possibilities. It is clean
because complexity is organised, contextual, and revealed only when it becomes
useful.

## What exists today

This is the Phase 1 core, plus the Phase 0 spike proven end to end.

- **Learning-led content model** — authoring is organised by *purpose*
  (Explain, Demonstrate, Practise, Decide, Check, Reflect), not by a catalogue
  of widgets. Outcomes are first-class, and questions and decisions map back to
  them so alignment can actually be checked.
- **One workspace, four stages** — Build, Preview, Review, Publish. The same
  project seen through the next stage of the workflow, never a different
  product.
- **A single renderer** — the editor canvas, the standalone HTML export and the
  SCORM package all use the same React components and the same stylesheet, so
  what an author approves is what a learner receives.
- **SCORM 1.2 publishing** — a valid `imsmanifest.xml` at the ZIP root, a
  compact resume-state codec built for the 4,096-character ceiling, and a player
  that tracks status, score, location and suspend data.
- **Standalone web publishing** — the course in one HTML file with its media
  alongside. Works from a web host, a shared folder or a USB drive.
- **Media that travels with the course** — images are uploaded, stored per
  course, and copied into the package with relative paths and manifest entries.
  A published course never depends on another website staying up.
- **Accessibility as the product** — WCAG 2.2 AA defaults in the output and
  ATAG 2.0 thinking in the authoring interface: native semantics first, visible
  focus, 44px targets, live-region announcements, keyboard operation throughout,
  and a preflight checker that names each problem *and* its repair.
- **Instructional preflight** — alongside accessibility, it flags the assessment
  problems that let learners pass without understanding: answer-position bias,
  the correct option being conspicuously longest, feedback that only says
  "Correct", decisions with no consequences, outcomes nothing assesses, and
  branches that go nowhere.

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000
```

A worked example course is seeded on first run. It is deliberately small but
exercises the whole model — an outcome, explanatory content, a decision that
branches to targeted coaching, a question with per-option feedback, and a
reflection.

```bash
npm run build        # production build
npm test             # unit tests + the browser integration suite
npm run typecheck
```

The integration suite drives a published package in headless Chromium under a
mock SCORM 1.2 LMS. If Playwright's browser is provisioned elsewhere (CI images,
sandboxes), point at it:

```bash
CHROMIUM_PATH=/opt/pw-browsers/chromium npm test
```

## Architecture

The guiding decision is **build the authoring layer, not the runtime**. The
commodity parts are delegated; the differentiated part — an accessible,
learning-led block editor — is what we own.

```
src/
├─ schema/      Zod content model. Course → sections → lessons → blocks,
│               plus outcomes, theme tokens and completion rules.
├─ renderer/    React components producing semantic HTML, the learner
│               stylesheet, and asset-reference resolution. Used by the
│               canvas AND every published output.
├─ runtime/     Dependency-free logic shared by the editor and the package:
│               the suspend_data codec, the SCORM 1.2 SCO adapter, the runtime
│               model projection, and the scoring/completion rules.
├─ publish/     HTML assembly, imsmanifest.xml, JSZip packaging, preflight,
│               and the player (bundled from TypeScript at publish time).
├─ editor/      The studio: outline, canvas, contextual inspector, panels.
├─ server/      File-backed course store, media storage, and the seeded example.
└─ app/         Next.js App Router pages and API routes.
```

### Why the player is bundled from source

The published player imports the *same* `runtime/` modules the authoring app
uses — the same tested codec, the same scoring rules. It is bundled with esbuild
at publish time rather than maintained as a parallel JavaScript copy, because a
second implementation is a second set of bugs and a guaranteed source of drift
between what preview reports and what the LMS records.

### Why `scorm-again` is not the content-side wrapper

`scorm-again` is an excellent library, but it implements the **LMS half** of the
conversation: it *provides* `window.API`. Inside a published package we are the
SCO, so what is needed is the other half — discover the API the LMS exposed and
talk to it defensively. That adapter lives in `src/runtime/scorm12.ts`.
`scorm-again` is the right tool for the in-app LMS test harness, which is where
it is headed.

### How media reaches the learner

Uploads are referenced in content as `asset:<id>`, never as a URL, and each
destination supplies its own resolver: app routes in the editor and preview,
relative paths inside a package. The author's content is therefore never
rewritten per destination, and a course cannot end up pointing at
`localhost` once it is inside an LMS.

Referenced files — only referenced ones — are copied into the package and
declared in the manifest. SVG uploads are refused: it is a document format that
can carry script, and it would be served from our own origin.

### The constraint that shaped everything

SCORM 1.2 guarantees only **4,096 characters** for `cmi.suspend_data`. Overflow
is silently truncated by most LMSs, and a truncated blob decodes to nothing —
which learners experience as "the course keeps restarting".

So resume state is compact from the outset: a version tag, a structure
fingerprint, a base-36 cursor, a base64url bitfield of visited lessons, and one
base-36 integer per answer packing its option mask, attempts and correctness.
A 300-question course fits comfortably. Beyond that, `encodeWithBudget` sheds
the least valuable detail deliberately — score buckets first, then per-answer
detail, then visited detail — so the learner always keeps their place. The
Publish panel shows the worst-case size against the ceiling *before* upload.

The fingerprint means state is restored only when it belongs to this exact
course structure. Editing prose does not reset a learner's progress;
re-sequencing the course does, and that is the safe behaviour.

## Testing

89 tests across six suites:

| Suite | Covers |
| --- | --- |
| `suspend.test.ts` | Codec round-trips, packing limits, budget degradation |
| `tracking.test.ts` | Scoring, partial credit, completion rules, fingerprints |
| `manifest.test.ts` | SCORM 1.2 manifest structure, mastery score, XML escaping |
| `preflight.test.ts` | Contrast maths, accessibility and assessment findings |
| `assets.test.ts` | Reference resolution across editor and package contexts |
| `package.integration.test.ts` | A real package driven in Chromium under a mock LMS |

The integration suite is the Phase 0 spike kept permanently: it publishes a
package, loads it in a browser beneath a mock SCORM 1.2 LMS, drives it the way a
learner would, and asserts on the values the LMS records — including exiting
part-way and resuming.

**Before going live, still test in SCORM Cloud, then in LearnUpon.** A mock LMS
proves the content is correct; it cannot prove a particular LMS agrees.

## Roadmap

**Phase 1 — the excellent core** *(largely complete)*
Remaining: PDF export via Playwright, reusable blocks and sections, version
history, comments and review links, AI-assisted outlining and QA. A media
*library* — browsing and reusing an upload across several blocks — is still to
come; today each image is chosen per block.

**Phase 2 — next-level instructional authoring**
Variables and states, a visual Logic Map for branching, scenario scoring across
several decisions, adaptive remediation, interactive video, guided software
simulations, question banks, SCORM 2004 (64,000-character headroom, separate
completion and success), xAPI and cmi5, localisation.

**Phase 3 — extensibility**
Custom component SDK, sandboxed JavaScript, API connections, custom xAPI events,
QTI import/export, LTI 1.3, analytics.

Custom components will have to declare their responsive behaviour, keyboard
behaviour, focus handling, screen-reader labels, alternative presentation and
tracking behaviour before they are allowed to run.

## Licence

Private, unreleased.
