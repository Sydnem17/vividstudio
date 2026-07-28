import Link from "next/link";
import { listCourses } from "@/server/store";
import { NewCourseButton } from "@/editor/NewCourseButton";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const courses = await listCourses();

  return (
    <main className="mx-auto max-w-4xl px-6 py-16">
      <header className="mb-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-studio-brand">
          Vivid Studio
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Your courses</h1>
        <p className="mt-2 max-w-prose text-studio-muted">
          Simple by default. Powerful on demand. Learning-led throughout.
        </p>
      </header>

      <div className="mb-8">
        <NewCourseButton />
      </div>

      <ul className="grid gap-3">
        {courses.map((course) => (
          <li key={course.id}>
            <Link
              href={`/build/${course.id}`}
              className="block rounded-xl border border-studio-line bg-studio-panel p-5 transition hover:border-studio-brand"
            >
              <p className="text-lg font-semibold">{course.title}</p>
              {course.description ? (
                <p className="mt-1 line-clamp-2 text-sm text-studio-muted">{course.description}</p>
              ) : null}
              <p className="mt-3 text-xs text-studio-muted">
                {course.sections.reduce((total, section) => total + section.lessons.length, 0)}{" "}
                lessons · {course.outcomes.length} outcome
                {course.outcomes.length === 1 ? "" : "s"} · updated{" "}
                {new Date(course.updatedAt).toLocaleDateString("en-AU", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      {courses.length === 0 ? (
        <p className="rounded-xl border border-dashed border-studio-line p-8 text-center text-studio-muted">
          No courses yet. Start with the outcome you need learners to achieve.
        </p>
      ) : null}
    </main>
  );
}
