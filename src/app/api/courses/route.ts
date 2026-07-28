import { NextResponse } from "next/server";
import { createCourse, listCourses } from "@/server/store";
import { createCourse as newCourse } from "@/schema/factories";

export async function GET() {
  const courses = await listCourses();
  return NextResponse.json(
    courses.map((course) => ({
      id: course.id,
      title: course.title,
      description: course.description,
      updatedAt: course.updatedAt,
      lessonCount: course.sections.reduce((total, section) => total + section.lessons.length, 0),
    })),
  );
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const course = newCourse(typeof body.title === "string" && body.title ? body.title : undefined);
  return NextResponse.json(await createCourse(course), { status: 201 });
}
