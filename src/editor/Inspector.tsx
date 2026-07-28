"use client";

import type { Block } from "@/schema/blocks";
import { BLOCK_META } from "@/schema/blocks";
import { allLessons } from "@/schema/course";
import { newId } from "@/schema/factories";
import { PURPOSE_META, PURPOSE_ORDER } from "@/schema/purpose";
import {
  CheckField,
  ColorField,
  FieldGroup,
  InlineHint,
  NumberField,
  SelectField,
  TextField,
} from "./fields";
import { ImageField } from "./ImageField";
import { useEditor, useSelectedLesson } from "./store";

/**
 * The inspector shows only what applies to the current selection. A text block
 * does not need retry rules; a decision does not need image sizing. Depth is
 * reached by selecting something that has depth, not by wading through it.
 */
export function Inspector() {
  const course = useEditor((state) => state.course);
  const lesson = useSelectedLesson();
  const selectedBlockId = useEditor((state) => state.selectedBlockId);

  const block = lesson?.blocks.find((item) => item.id === selectedBlockId);

  return (
    <aside aria-label="Settings" className="flex h-full flex-col overflow-y-auto">
      <div className="border-b border-studio-line px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-studio-muted">
          {block ? BLOCK_META[block.type].label : lesson ? "Lesson" : "Course"}
        </h2>
      </div>
      <div className="grid gap-5 px-4 py-4">
        {block ? <BlockInspector block={block} /> : lesson ? <LessonInspector /> : null}
        {!block && !lesson ? <CourseInspector /> : null}
      </div>
    </aside>
  );
}

// ─── Lesson ──────────────────────────────────────────────────────────────────

function LessonInspector() {
  const lesson = useSelectedLesson()!;
  const course = useEditor((state) => state.course);
  const updateLesson = useEditor((state) => state.updateLesson);

  return (
    <>
      <FieldGroup title="This lesson">
        <TextField
          label="Title"
          value={lesson.title}
          onChange={(title) => updateLesson(lesson.id, { title })}
        />
        <SelectField
          label="Purpose"
          value={lesson.purpose}
          options={PURPOSE_ORDER.map((purpose) => ({
            value: purpose,
            label: PURPOSE_META[purpose].label,
          }))}
          onChange={(purpose) => updateLesson(lesson.id, { purpose })}
          help={PURPOSE_META[lesson.purpose].question}
        />
      </FieldGroup>

      {course.outcomes.length > 0 ? (
        <FieldGroup title="Outcomes this serves">
          {course.outcomes.map((outcome) => (
            <CheckField
              key={outcome.id}
              label={outcome.statement || "Untitled outcome"}
              checked={lesson.outcomeIds.includes(outcome.id)}
              onChange={(checked) =>
                updateLesson(lesson.id, {
                  outcomeIds: checked
                    ? [...lesson.outcomeIds, outcome.id]
                    : lesson.outcomeIds.filter((id) => id !== outcome.id),
                })
              }
            />
          ))}
        </FieldGroup>
      ) : null}

      <FieldGroup title="Sequencing">
        <CheckField
          label="Reached only by a decision"
          checked={lesson.branchTargetOnly}
          onChange={(branchTargetOnly) => updateLesson(lesson.id, { branchTargetOnly })}
          help="Keeps this lesson out of the main path. Use it for targeted coaching after a particular choice."
        />
      </FieldGroup>
    </>
  );
}

function CourseInspector() {
  const course = useEditor((state) => state.course);
  const updateCourse = useEditor((state) => state.updateCourse);
  const updateTheme = useEditor((state) => state.updateTheme);

  return (
    <>
      <FieldGroup title="Course">
        <TextField
          label="Title"
          value={course.title}
          onChange={(title) => updateCourse({ title })}
        />
        <TextField
          label="Description"
          multiline
          value={course.description}
          onChange={(description) => updateCourse({ description })}
        />
      </FieldGroup>
      <FieldGroup title="Theme">
        <ColorField label="Brand" value={course.theme.brand} onChange={(brand) => updateTheme({ brand })} />
        <ColorField
          label="Text on brand"
          value={course.theme.brandContrast}
          onChange={(brandContrast) => updateTheme({ brandContrast })}
        />
      </FieldGroup>
    </>
  );
}

// ─── Blocks ──────────────────────────────────────────────────────────────────

function BlockInspector({ block }: { block: Block }) {
  const update = useEditor((state) => state.updateBlock);
  const patch = (values: Partial<Block>) => update(block.id, values);

  switch (block.type) {
    case "heading":
      return (
        <FieldGroup title="Heading">
          <TextField label="Text" value={block.text} onChange={(text) => patch({ text })} />
          <SelectField
            label="Level"
            value={String(block.level) as "2" | "3"}
            options={[
              { value: "2", label: "Main heading" },
              { value: "3", label: "Sub-heading" },
            ]}
            onChange={(level) => patch({ level: Number(level) as 2 | 3 })}
            help="Headings create the structure screen-reader users navigate by. Do not skip a level."
          />
        </FieldGroup>
      );

    case "text":
      return (
        <FieldGroup title="Text">
          <TextField
            label="Body"
            multiline
            rows={10}
            value={block.text}
            onChange={(text) => patch({ text })}
          />
          <InlineHint />
        </FieldGroup>
      );

    case "list":
      return (
        <FieldGroup title="List">
          <SelectField
            label="Style"
            value={block.ordered ? "ordered" : "unordered"}
            options={[
              { value: "unordered", label: "Bullets" },
              { value: "ordered", label: "Numbered" },
            ]}
            onChange={(style) => patch({ ordered: style === "ordered" })}
          />
          <RepeatableStrings
            label="Items"
            values={block.items}
            onChange={(items) => patch({ items })}
          />
        </FieldGroup>
      );

    case "image":
      return (
        <>
          <FieldGroup title="Source">
            <ImageField
              label="File"
              value={{
                src: block.src,
                naturalWidth: block.naturalWidth,
                naturalHeight: block.naturalHeight,
              }}
              onChange={(image) =>
                patch({
                  src: image.src,
                  naturalWidth: image.naturalWidth,
                  naturalHeight: image.naturalHeight,
                })
              }
            />
            <SelectField
              label="Width"
              value={block.width}
              options={[
                { value: "full", label: "Full width" },
                { value: "wide", label: "Content width" },
                { value: "inline", label: "Small" },
              ]}
              onChange={(width) => patch({ width })}
            />
            <TextField
              label="Caption"
              value={block.caption ?? ""}
              onChange={(caption) => patch({ caption })}
            />
          </FieldGroup>
          <FieldGroup title="Accessibility">
            {/* The decision is put in front of the author as soon as an image
                exists, rather than being discovered by preflight later. */}
            {block.src && !block.decorative && !block.alt.trim() ? (
              <p className="rounded-lg border border-studio-accent/40 bg-studio-accent/5 p-2 text-xs">
                This image still needs alternative text, or marking as decorative.
              </p>
            ) : null}
            <CheckField
              label="Decorative — adds nothing to the meaning"
              checked={block.decorative}
              onChange={(decorative) => patch({ decorative })}
              help="Decorative images are hidden from screen readers. Anything that carries meaning needs alternative text."
            />
            {!block.decorative ? (
              <TextField
                label="Alternative text"
                multiline
                rows={3}
                value={block.alt}
                onChange={(alt) => patch({ alt })}
                help="Say what the image tells the learner, not that it is an image."
              />
            ) : null}
            <TextField
              label="Long description"
              multiline
              rows={4}
              value={block.longDescription ?? ""}
              onChange={(longDescription) => patch({ longDescription })}
              help="For charts and diagrams: the detail that will not fit in alternative text."
            />
          </FieldGroup>
        </>
      );

    case "callout":
      return (
        <FieldGroup title="Callout">
          <SelectField
            label="Tone"
            value={block.tone}
            options={[
              { value: "note", label: "Note" },
              { value: "important", label: "Important" },
              { value: "tip", label: "Tip" },
              { value: "warning", label: "Warning" },
            ]}
            onChange={(tone) => patch({ tone })}
            help="The tone shows as a label as well as a colour, so it still reads in greyscale."
          />
          <TextField label="Title" value={block.title} onChange={(title) => patch({ title })} />
          <TextField
            label="Body"
            multiline
            value={block.body}
            onChange={(body) => patch({ body })}
          />
        </FieldGroup>
      );

    case "keyPoints":
      return (
        <FieldGroup title="Key points">
          <TextField label="Title" value={block.title} onChange={(title) => patch({ title })} />
          <RepeatableStrings
            label="Points"
            values={block.points}
            onChange={(points) => patch({ points })}
          />
        </FieldGroup>
      );

    case "steps":
      return (
        <FieldGroup title="Process steps">
          <TextField label="Title" value={block.title} onChange={(title) => patch({ title })} />
          {block.steps.map((step, index) => (
            <div key={step.id} className="rounded-lg border border-studio-line p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-studio-muted">Step {index + 1}</span>
                <RemoveButton
                  label={`step ${index + 1}`}
                  disabled={block.steps.length <= 1}
                  onClick={() =>
                    patch({ steps: block.steps.filter((item) => item.id !== step.id) })
                  }
                />
              </div>
              <div className="grid gap-2">
                <TextField
                  label="Title"
                  value={step.title}
                  onChange={(title) =>
                    patch({
                      steps: block.steps.map((item) =>
                        item.id === step.id ? { ...item, title } : item,
                      ),
                    })
                  }
                />
                <TextField
                  label="Detail"
                  multiline
                  value={step.body}
                  onChange={(body) =>
                    patch({
                      steps: block.steps.map((item) =>
                        item.id === step.id ? { ...item, body } : item,
                      ),
                    })
                  }
                />
                <StepImageField
                  image={step.image}
                  onChange={(image) =>
                    patch({
                      steps: block.steps.map((item) =>
                        item.id === step.id ? { ...item, image } : item,
                      ),
                    })
                  }
                />
              </div>
            </div>
          ))}
          <AddButton
            label="Add step"
            onClick={() =>
              patch({ steps: [...block.steps, { id: newId("s"), title: "", body: "" }] })
            }
          />
        </FieldGroup>
      );

    case "accordion":
      return (
        <FieldGroup title="Reveal">
          <TextField label="Title" value={block.title} onChange={(title) => patch({ title })} />
          {block.items.map((item, index) => (
            <div key={item.id} className="rounded-lg border border-studio-line p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-studio-muted">Item {index + 1}</span>
                <RemoveButton
                  label={`item ${index + 1}`}
                  disabled={block.items.length <= 1}
                  onClick={() =>
                    patch({ items: block.items.filter((entry) => entry.id !== item.id) })
                  }
                />
              </div>
              <div className="grid gap-2">
                <TextField
                  label="Summary"
                  value={item.summary}
                  onChange={(summary) =>
                    patch({
                      items: block.items.map((entry) =>
                        entry.id === item.id ? { ...entry, summary } : entry,
                      ),
                    })
                  }
                />
                <TextField
                  label="Detail"
                  multiline
                  value={item.detail}
                  onChange={(detail) =>
                    patch({
                      items: block.items.map((entry) =>
                        entry.id === item.id ? { ...entry, detail } : entry,
                      ),
                    })
                  }
                />
              </div>
            </div>
          ))}
          <AddButton
            label="Add item"
            onClick={() =>
              patch({ items: [...block.items, { id: newId("i"), summary: "", detail: "" }] })
            }
          />
        </FieldGroup>
      );

    case "flipCard":
      return (
        <FieldGroup title="Flip card">
          <TextField
            label="Front (the prompt)"
            multiline
            value={block.front}
            onChange={(front) => patch({ front })}
          />
          <TextField
            label="Back (the answer)"
            multiline
            value={block.back}
            onChange={(back) => patch({ back })}
          />
          <TextField
            label="Reveal button label"
            value={block.frontLabel}
            onChange={(frontLabel) => patch({ frontLabel })}
          />
        </FieldGroup>
      );

    case "reflection":
      return (
        <FieldGroup title="Reflection">
          <TextField
            label="Prompt"
            multiline
            value={block.prompt}
            onChange={(prompt) => patch({ prompt })}
          />
          <NumberField
            label="Suggested minimum words"
            value={block.minWords}
            min={0}
            onChange={(minWords) => patch({ minWords })}
            help="Reflections stay on the learner's device and are never sent to the LMS."
          />
        </FieldGroup>
      );

    case "mcq":
      return <McqInspector block={block} />;

    case "scenario":
      return <ScenarioInspector block={block} />;

    case "divider":
      return <p className="text-sm text-studio-muted">A divider has no settings.</p>;
  }
}

function McqInspector({ block }: { block: Extract<Block, { type: "mcq" }> }) {
  const update = useEditor((state) => state.updateBlock);
  const outcomes = useEditor((state) => state.course.outcomes);
  const patch = (values: Partial<Extract<Block, { type: "mcq" }>>) => update(block.id, values);

  return (
    <>
      <FieldGroup title="Question">
        <TextField
          label="Question"
          multiline
          value={block.stem}
          onChange={(stem) => patch({ stem })}
        />
        <CheckField
          label="More than one answer is correct"
          checked={block.multiple}
          onChange={(multiple) => patch({ multiple })}
        />
      </FieldGroup>

      <FieldGroup title="Options and feedback">
        {block.options.map((option, index) => (
          <div key={option.id} className="rounded-lg border border-studio-line p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-studio-muted">Option {index + 1}</span>
              <RemoveButton
                label={`option ${index + 1}`}
                disabled={block.options.length <= 2}
                onClick={() =>
                  patch({ options: block.options.filter((item) => item.id !== option.id) })
                }
              />
            </div>
            <div className="grid gap-2">
              <TextField
                label="Text"
                value={option.text}
                onChange={(text) =>
                  patch({
                    options: block.options.map((item) =>
                      item.id === option.id ? { ...item, text } : item,
                    ),
                  })
                }
              />
              <CheckField
                label="Correct"
                checked={option.correct}
                onChange={(correct) =>
                  patch({
                    options: block.options.map((item) =>
                      item.id === option.id
                        ? { ...item, correct }
                        : block.multiple
                          ? item
                          : // Single-answer questions can only have one correct
                            // option, so selecting one clears the others.
                            correct
                            ? { ...item, correct: false }
                            : item,
                    ),
                  })
                }
              />
              <TextField
                label="Feedback"
                multiline
                value={option.feedback}
                onChange={(feedback) =>
                  patch({
                    options: block.options.map((item) =>
                      item.id === option.id ? { ...item, feedback } : item,
                    ),
                  })
                }
                help="Say why. Feedback that only says 'Correct' teaches nothing."
              />
            </div>
          </div>
        ))}
        <AddButton
          label="Add option"
          onClick={() =>
            patch({
              options: [
                ...block.options,
                { id: newId("o"), text: "", correct: false, feedback: "" },
              ],
            })
          }
        />
      </FieldGroup>

      <FieldGroup title="Behaviour">
        <NumberField
          label="Attempts allowed"
          value={block.attempts}
          min={1}
          max={9}
          onChange={(attempts) => patch({ attempts })}
        />
        <CheckField
          label="Shuffle the options"
          checked={block.shuffle}
          onChange={(shuffle) => patch({ shuffle })}
        />
      </FieldGroup>

      <FieldGroup title="Assessment">
        <CheckField
          label="Practice only — not part of the score"
          checked={block.practiceOnly}
          onChange={(practiceOnly) => patch({ practiceOnly })}
        />
        {!block.practiceOnly ? (
          <NumberField
            label="Points"
            value={block.points}
            min={0}
            onChange={(points) => patch({ points })}
          />
        ) : null}
        <SelectField
          label="Evidence for outcome"
          value={block.outcomeId ?? ""}
          options={[
            { value: "", label: "Not mapped" },
            ...outcomes.map((outcome) => ({
              value: outcome.id,
              label: outcome.statement || "Untitled outcome",
            })),
          ]}
          onChange={(outcomeId) => patch({ outcomeId: outcomeId || null })}
          help="Mapping questions to outcomes is what lets Vivid Studio check alignment."
        />
      </FieldGroup>
    </>
  );
}

function ScenarioInspector({ block }: { block: Extract<Block, { type: "scenario" }> }) {
  const update = useEditor((state) => state.updateBlock);
  const course = useEditor((state) => state.course);
  const patch = (values: Partial<Extract<Block, { type: "scenario" }>>) =>
    update(block.id, values);

  const lessonOptions = [
    { value: "", label: "Continue in sequence" },
    ...allLessons(course).map(({ lesson }) => ({ value: lesson.id, label: lesson.title })),
  ];

  return (
    <>
      <FieldGroup title="The situation">
        <TextField
          label="Situation"
          multiline
          rows={6}
          value={block.situation}
          onChange={(situation) => patch({ situation })}
          help="Enough detail that the decision is genuinely difficult."
        />
        <TextField label="Prompt" value={block.prompt} onChange={(prompt) => patch({ prompt })} />
        <StepImageField image={block.image} onChange={(image) => patch({ image })} />
      </FieldGroup>

      <FieldGroup title="Choices and consequences">
        {block.choices.map((choice, index) => (
          <div key={choice.id} className="rounded-lg border border-studio-line p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-studio-muted">Choice {index + 1}</span>
              <RemoveButton
                label={`choice ${index + 1}`}
                disabled={block.choices.length <= 2}
                onClick={() =>
                  patch({ choices: block.choices.filter((item) => item.id !== choice.id) })
                }
              />
            </div>
            <div className="grid gap-2">
              <TextField
                label="What the learner chooses"
                value={choice.text}
                onChange={(text) => patchChoice(choice.id, { text })}
              />
              <TextField
                label="What happens next"
                multiline
                value={choice.consequence}
                onChange={(consequence) => patchChoice(choice.id, { consequence })}
              />
              <TextField
                label="Why it played out that way"
                multiline
                value={choice.why}
                onChange={(why) => patchChoice(choice.id, { why })}
              />
              <SelectField
                label="Quality"
                value={choice.quality}
                options={[
                  { value: "best", label: "Best course of action" },
                  { value: "acceptable", label: "Acceptable" },
                  { value: "poor", label: "Poor" },
                ]}
                onChange={(quality) => patchChoice(choice.id, { quality })}
              />
              <NumberField
                label="Score effect"
                value={choice.scoreDelta}
                onChange={(scoreDelta) => patchChoice(choice.id, { scoreDelta })}
              />
              <SelectField
                label="Then go to"
                value={choice.destination ?? ""}
                options={lessonOptions}
                onChange={(destination) => patchChoice(choice.id, { destination: destination || null })}
              />
            </div>
          </div>
        ))}
        <AddButton
          label="Add choice"
          onClick={() =>
            patch({
              choices: [
                ...block.choices,
                {
                  id: newId("c"),
                  text: "",
                  consequence: "",
                  why: "",
                  scoreDelta: 0,
                  quality: "acceptable" as const,
                  destination: null,
                },
              ],
            })
          }
        />
      </FieldGroup>

      <FieldGroup title="Scoring and retry">
        <TextField
          label="Score bucket"
          value={block.scoreKey}
          placeholder="e.g. safety"
          onChange={(scoreKey) => patch({ scoreKey })}
          help="Decisions sharing a bucket accumulate, so later consequences can reflect a pattern rather than one answer."
        />
        <CheckField
          label="Let the learner try a different choice"
          checked={block.allowRetry}
          onChange={(allowRetry) => patch({ allowRetry })}
        />
        <SelectField
          label="Evidence for outcome"
          value={block.outcomeId ?? ""}
          options={[
            { value: "", label: "Not mapped" },
            ...course.outcomes.map((outcome) => ({
              value: outcome.id,
              label: outcome.statement || "Untitled outcome",
            })),
          ]}
          onChange={(outcomeId) => patch({ outcomeId: outcomeId || null })}
        />
      </FieldGroup>
    </>
  );

  function patchChoice(choiceId: string, values: Partial<(typeof block.choices)[number]>) {
    patch({
      choices: block.choices.map((item) => (item.id === choiceId ? { ...item, ...values } : item)),
    });
  }
}

// ─── Small shared controls ───────────────────────────────────────────────────

type EmbeddedImage = { src: string; alt: string; naturalWidth?: number; naturalHeight?: number };

/**
 * The optional image on a step or a decision. These have no decorative option:
 * an image inside a process step or a workplace situation is there to carry
 * information, so it always needs a description.
 */
function StepImageField({
  image,
  onChange,
}: {
  image: EmbeddedImage | undefined;
  onChange: (image: EmbeddedImage | undefined) => void;
}) {
  return (
    <div className="grid gap-2">
      <ImageField
        label="Image (optional)"
        value={{
          src: image?.src ?? "",
          naturalWidth: image?.naturalWidth,
          naturalHeight: image?.naturalHeight,
        }}
        onChange={(next) =>
          onChange(
            next.src
              ? {
                  src: next.src,
                  alt: image?.alt ?? "",
                  naturalWidth: next.naturalWidth,
                  naturalHeight: next.naturalHeight,
                }
              : undefined,
          )
        }
      />
      {image?.src ? (
        <TextField
          label="Alternative text"
          multiline
          rows={2}
          value={image.alt}
          onChange={(alt) => onChange({ ...image, alt })}
          help="Describe what the image shows the learner."
        />
      ) : null}
    </div>
  );
}

function RepeatableStrings({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <div>
      <span className="studio-label">{label}</span>
      <div className="grid gap-2">
        {values.map((value, index) => (
          <div key={index} className="flex gap-2">
            <input
              className="studio-field"
              value={value}
              aria-label={`${label} item ${index + 1}`}
              onChange={(event) =>
                onChange(values.map((item, position) => (position === index ? event.target.value : item)))
              }
            />
            <RemoveButton
              label={`${label} item ${index + 1}`}
              disabled={values.length <= 1}
              onClick={() => onChange(values.filter((_, position) => position !== index))}
            />
          </div>
        ))}
      </div>
      <AddButton label="Add item" onClick={() => onChange([...values, ""])} />
    </div>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="mt-2 rounded-lg border border-dashed border-studio-line px-3 py-2 text-xs font-semibold text-studio-brand hover:border-studio-brand"
      onClick={onClick}
    >
      + {label}
    </button>
  );
}

function RemoveButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="h-8 w-8 shrink-0 rounded text-studio-muted hover:bg-studio-bg hover:text-studio-accent disabled:opacity-30"
      onClick={onClick}
      disabled={disabled}
      title={`Remove ${label}`}
    >
      <span aria-hidden="true">×</span>
      <span className="sr-only">Remove {label}</span>
    </button>
  );
}
