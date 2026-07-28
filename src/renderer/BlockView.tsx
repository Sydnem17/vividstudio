import type { ReactNode } from "react";
import type { Block } from "@/schema/blocks";
import { renderInline, renderParagraphs } from "./inline";

/**
 * The single renderer. The editor canvas, the standalone HTML export and the
 * SCORM package all use these components, so what an author sees while writing
 * is what the learner gets — there is no second implementation to drift.
 *
 * Interactivity is added afterwards by the player script, which binds to the
 * `data-vs-*` hooks below. Markup is therefore meaningful and operable in the
 * DOM before any JavaScript runs.
 */

export interface BlockViewProps {
  block: Block;
  /** Position in the course-wide interaction list; the player's state index. */
  interactionIndex?: number;
}

export function BlockView({ block, interactionIndex }: BlockViewProps): ReactNode {
  switch (block.type) {
    case "heading": {
      const Tag = block.level === 2 ? "h2" : "h3";
      return <Tag className="vs-heading">{block.text}</Tag>;
    }

    case "text":
      return <div className="vs-text">{renderParagraphs(block.text)}</div>;

    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag className="vs-list">
          {block.items.map((item, index) => (
            <li key={index}>{renderInline(item)}</li>
          ))}
        </Tag>
      );
    }

    case "image": {
      if (!block.src) return null;
      const image = (
        <img
          className={`vs-image vs-image--${block.width}`}
          src={block.src}
          alt={block.decorative ? "" : block.alt}
          {...(block.longDescription ? { "aria-describedby": `${block.id}-desc` } : {})}
        />
      );
      if (!block.caption && !block.longDescription) return image;
      return (
        <figure className="vs-figure">
          {image}
          {block.caption ? <figcaption>{renderInline(block.caption)}</figcaption> : null}
          {block.longDescription ? (
            <details className="vs-longdesc" id={`${block.id}-desc`}>
              <summary>Description of this image</summary>
              {renderParagraphs(block.longDescription)}
            </details>
          ) : null}
        </figure>
      );
    }

    case "callout":
      return (
        <aside className={`vs-callout vs-callout--${block.tone}`} aria-label={block.title || undefined}>
          {block.title ? <p className="vs-callout__title">{block.title}</p> : null}
          <div className="vs-callout__body">{renderParagraphs(block.body)}</div>
        </aside>
      );

    case "keyPoints":
      return (
        <section className="vs-keypoints" aria-labelledby={`${block.id}-title`}>
          <h3 className="vs-keypoints__title" id={`${block.id}-title`}>
            {block.title}
          </h3>
          <ul>
            {block.points.map((point, index) => (
              <li key={index}>{renderInline(point)}</li>
            ))}
          </ul>
        </section>
      );

    case "steps":
      return (
        <section
          className="vs-steps"
          {...(block.title ? { "aria-labelledby": `${block.id}-title` } : {})}
        >
          {block.title ? (
            <h3 className="vs-steps__title" id={`${block.id}-title`}>
              {block.title}
            </h3>
          ) : null}
          <ol className="vs-steps__list">
            {block.steps.map((step) => (
              <li key={step.id} className="vs-steps__step">
                <h4 className="vs-steps__step-title">{step.title}</h4>
                {renderParagraphs(step.body)}
                {step.image?.src ? (
                  <img className="vs-image vs-image--wide" src={step.image.src} alt={step.image.alt} />
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      );

    case "accordion":
      // Native disclosure: keyboard-operable and screen-reader-announced with
      // no ARIA to get wrong, and it stays open when the page is printed.
      return (
        <section
          className="vs-accordion"
          {...(block.title ? { "aria-labelledby": `${block.id}-title` } : {})}
        >
          {block.title ? (
            <h3 className="vs-accordion__title" id={`${block.id}-title`}>
              {block.title}
            </h3>
          ) : null}
          {block.items.map((item) => (
            <details key={item.id} className="vs-accordion__item">
              <summary>{item.summary}</summary>
              <div className="vs-accordion__detail">{renderParagraphs(item.detail)}</div>
            </details>
          ))}
        </section>
      );

    case "flipCard":
      return (
        <div className="vs-flip" data-vs-flip={block.id}>
          <div className="vs-flip__face" data-vs-face="front">
            {renderParagraphs(block.front)}
          </div>
          <div className="vs-flip__face" data-vs-face="back" hidden>
            {renderParagraphs(block.back)}
          </div>
          <button
            type="button"
            className="vs-button vs-button--quiet"
            data-vs-flip-toggle={block.id}
            data-vs-label-front={block.frontLabel}
            data-vs-label-back={block.backLabel}
            aria-expanded="false"
          >
            {block.frontLabel}
          </button>
        </div>
      );

    case "mcq":
      return (
        <McqView block={block} interactionIndex={interactionIndex} />
      );

    case "scenario":
      return <ScenarioView block={block} interactionIndex={interactionIndex} />;

    case "reflection":
      return (
        <div className="vs-reflection" data-vs-reflection={block.id}>
          <label className="vs-reflection__prompt" htmlFor={`${block.id}-input`}>
            {renderInline(block.prompt)}
          </label>
          <textarea
            id={`${block.id}-input`}
            className="vs-reflection__input"
            rows={4}
            placeholder={block.placeholder}
            {...(block.minWords > 0
              ? { "aria-describedby": `${block.id}-hint`, "data-vs-min-words": block.minWords }
              : {})}
          />
          {block.minWords > 0 ? (
            <p className="vs-hint" id={`${block.id}-hint`}>
              Around {block.minWords} words or more. Your notes stay on this device.
            </p>
          ) : (
            <p className="vs-hint">Your notes stay on this device.</p>
          )}
        </div>
      );

    case "divider":
      return <hr className="vs-divider" />;
  }
}

function McqView({
  block,
  interactionIndex,
}: {
  block: Extract<Block, { type: "mcq" }>;
  interactionIndex?: number;
}) {
  const inputType = block.multiple ? "checkbox" : "radio";
  return (
    <section
      className="vs-question"
      data-vs-interaction={interactionIndex}
      data-vs-type="mcq"
      data-vs-block={block.id}
      data-vs-multiple={block.multiple ? "1" : "0"}
      data-vs-attempts={block.attempts}
      data-vs-timing={block.feedbackTiming}
    >
      <fieldset className="vs-question__set">
        <legend className="vs-question__stem">{renderInline(block.stem)}</legend>
        <p className="vs-hint">
          {block.multiple ? "Select all that apply." : "Select one answer."}
        </p>
        <ul className="vs-options">
          {block.options.map((option, index) => (
            <li key={option.id} className="vs-options__item">
              <input
                type={inputType}
                id={`${block.id}-${option.id}`}
                name={block.id}
                value={index}
                data-vs-option={index}
              />
              <label htmlFor={`${block.id}-${option.id}`}>{renderInline(option.text)}</label>
              <div
                className="vs-options__feedback"
                data-vs-option-feedback={index}
                data-vs-correct={option.correct ? "1" : "0"}
                hidden
              >
                {renderParagraphs(option.feedback)}
              </div>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="vs-question__actions">
        <button type="button" className="vs-button" data-vs-submit>
          Check my answer
        </button>
        <button type="button" className="vs-button vs-button--quiet" data-vs-retry hidden>
          Try again
        </button>
      </div>
      {/* Results are announced rather than merely appearing. */}
      <div className="vs-feedback" data-vs-feedback role="status" aria-live="polite" hidden />
    </section>
  );
}

function ScenarioView({
  block,
  interactionIndex,
}: {
  block: Extract<Block, { type: "scenario" }>;
  interactionIndex?: number;
}) {
  return (
    <section
      className="vs-scenario"
      data-vs-interaction={interactionIndex}
      data-vs-type="scenario"
      data-vs-block={block.id}
      data-vs-retry-allowed={block.allowRetry ? "1" : "0"}
      aria-labelledby={`${block.id}-prompt`}
    >
      <div className="vs-scenario__situation">{renderParagraphs(block.situation)}</div>
      {block.image?.src ? (
        <img className="vs-image vs-image--wide" src={block.image.src} alt={block.image.alt} />
      ) : null}
      <h3 className="vs-scenario__prompt" id={`${block.id}-prompt`}>
        {block.prompt}
      </h3>
      <ul className="vs-choices">
        {block.choices.map((choice, index) => (
          <li key={choice.id}>
            <button
              type="button"
              className="vs-choice"
              data-vs-choice={index}
              data-vs-destination={choice.destination ?? ""}
            >
              {choice.text}
            </button>
            <div className="vs-choice__outcome" data-vs-choice-outcome={index} hidden>
              <div className="vs-choice__consequence">{renderParagraphs(choice.consequence)}</div>
              {choice.why ? (
                <div className="vs-choice__why">
                  <p className="vs-choice__why-label">Why this happened</p>
                  {renderParagraphs(choice.why)}
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <div className="vs-feedback" data-vs-feedback role="status" aria-live="polite" hidden />
      {block.allowRetry ? (
        <button type="button" className="vs-button vs-button--quiet" data-vs-retry hidden>
          Make a different choice
        </button>
      ) : null}
    </section>
  );
}
