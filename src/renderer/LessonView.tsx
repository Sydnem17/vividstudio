import type { Lesson } from "@/schema/course";
import { BlockView } from "./BlockView";
import { passthroughResolver, type AssetResolver } from "./assets";

export interface LessonViewProps {
  lesson: Lesson;
  /** Block id → course-wide interaction index, so runtime state stays stable. */
  interactionIndices: Record<string, number>;
  /** Hidden until navigated to, in the published single-file output. */
  hidden?: boolean;
  headingId?: string;
  resolveAsset?: AssetResolver;
}

export function LessonView({
  lesson,
  interactionIndices,
  hidden,
  headingId,
  resolveAsset = passthroughResolver,
}: LessonViewProps) {
  return (
    <article
      className="vs-lesson"
      data-vs-lesson={lesson.id}
      hidden={hidden}
      aria-labelledby={headingId ?? `${lesson.id}-title`}
      // Focus moves here on navigation so screen-reader users land on the new content.
      tabIndex={-1}
    >
      <h1 className="vs-lesson__title" id={headingId ?? `${lesson.id}-title`}>
        {lesson.title}
      </h1>
      {lesson.blocks.map((block) => (
        <div className="vs-block" key={block.id} data-vs-block-wrap={block.id}>
          <BlockView
            block={block}
            interactionIndex={interactionIndices[block.id]}
            resolveAsset={resolveAsset}
          />
        </div>
      ))}
    </article>
  );
}
