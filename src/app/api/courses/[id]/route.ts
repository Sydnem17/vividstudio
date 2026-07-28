import { NextResponse } from "next/server";
import { Course } from "@/schema/course";
import { deleteCourse, getCourse, saveCourse } from "@/server/store";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const course = await getCourse((await params).id);
  if (!course) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(course);
}

export async function PUT(request: Request, { params }: Params) {
  const { id } = await params;
  const parsed = Course.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid course", issues: parsed.error.issues.slice(0, 10) },
      { status: 400 },
    );
  }
  if (parsed.data.id !== id) {
    return NextResponse.json({ error: "Course id mismatch" }, { status: 400 });
  }
  return NextResponse.json(await saveCourse(parsed.data));
}

export async function DELETE(_request: Request, { params }: Params) {
  await deleteCourse((await params).id);
  return new NextResponse(null, { status: 204 });
}
