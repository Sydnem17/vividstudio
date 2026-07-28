import { notFound } from "next/navigation";
import { Studio } from "@/editor/Studio";
import { getCourse } from "@/server/store";

export const dynamic = "force-dynamic";

export default async function BuildPage({ params }: { params: Promise<{ id: string }> }) {
  const course = await getCourse((await params).id);
  if (!course) notFound();
  return <Studio initialCourse={course} />;
}
