import type { Course } from "@/schema/course";
import { allLessons, interactionIndex } from "@/schema/course";
import { passthroughResolver, type AssetResolver } from "./assets";
import { LessonView } from "./LessonView";

/**
 * The learner-facing document body, shared by the standalone HTML export and
 * the SCORM package. Every lesson is present in the DOM; the player reveals one
 * at a time. That keeps the package to a single file, makes the whole course
 * printable, and means "next" costs no network request inside an LMS frame.
 */
export function CourseDocument({
  course,
  resolveAsset = passthroughResolver,
}: {
  course: Course;
  resolveAsset?: AssetResolver;
}) {
  const indices: Record<string, number> = {};
  interactionIndex(course).forEach((entry, index) => {
    indices[entry.blockId] = index;
  });

  const lessons = allLessons(course).map(({ lesson }) => lesson);
  const linear = lessons.filter((lesson) => !lesson.branchTargetOnly);

  return (
    <div className="vs-app" data-vs-app>
      <a className="vs-skip" href="#vs-main">
        Skip to content
      </a>

      <header className="vs-topbar">
        <p className="vs-topbar__title">{course.title}</p>
        <div className="vs-progress">
          <div className="vs-progress__track">
            <div className="vs-progress__fill" data-vs-progress-fill style={{ width: "0%" }} />
          </div>
          <p className="vs-progress__label" data-vs-progress-label>
            Lesson 1 of {linear.length}
          </p>
        </div>
      </header>

      <div className="vs-layout">
        <nav className="vs-contents" aria-label="Course contents">
          <h2 className="vs-contents__title">Contents</h2>
          {course.sections.map((section) => (
            <div key={section.id} className="vs-contents__section">
              <p className="vs-contents__section-title">{section.title}</p>
              <ol className="vs-contents__list">
                {section.lessons
                  .filter((lesson) => !lesson.branchTargetOnly)
                  .map((lesson) => (
                    <li key={lesson.id}>
                      <button
                        type="button"
                        className="vs-contents__link"
                        data-vs-goto={lesson.id}
                        aria-current="false"
                      >
                        <span className="vs-contents__status" data-vs-lesson-status={lesson.id} />
                        {lesson.title}
                      </button>
                    </li>
                  ))}
              </ol>
            </div>
          ))}
        </nav>

        <main className="vs-main" id="vs-main">
          {lessons.map((lesson, index) => (
            <LessonView
              key={lesson.id}
              lesson={lesson}
              interactionIndices={indices}
              hidden={index !== 0}
              resolveAsset={resolveAsset}
            />
          ))}

          <div className="vs-nav">
            <button type="button" className="vs-button vs-button--quiet" data-vs-prev>
              Previous
            </button>
            <button type="button" className="vs-button" data-vs-next>
              Next
            </button>
          </div>

          <section className="vs-summary" data-vs-summary hidden aria-labelledby="vs-summary-title">
            <h1 className="vs-lesson__title" id="vs-summary-title">
              You have reached the end
            </h1>
            <div data-vs-summary-body />
            <button type="button" className="vs-button vs-button--quiet" data-vs-restart>
              Review the course again
            </button>
          </section>
        </main>
      </div>

      <div className="vs-sr-only" role="status" aria-live="polite" data-vs-announce />
    </div>
  );
}
