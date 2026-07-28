import { promises as fs } from "node:fs";
import path from "node:path";
import { Course } from "@/schema/course";
import { seedCourse } from "./seed";

/**
 * A file-backed course store. Deliberately boring: courses are JSON documents
 * on disk, which keeps the content model portable and makes version history a
 * later feature rather than a database migration.
 */

const ROOT = path.join(process.cwd(), ".data", "courses");

async function ensureRoot() {
  await fs.mkdir(ROOT, { recursive: true });
  const entries = await fs.readdir(ROOT);
  if (entries.filter((entry) => entry.endsWith(".json")).length === 0) {
    const seed = seedCourse();
    await write(seed);
  }
}

function file(id: string) {
  // Ids are generated internally, but never trust one that arrived over HTTP.
  const safe = id.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safe) throw new Error("Invalid course id");
  return path.join(ROOT, `${safe}.json`);
}

async function write(course: Course): Promise<Course> {
  await fs.mkdir(ROOT, { recursive: true });
  await fs.writeFile(file(course.id), JSON.stringify(course, null, 2), "utf8");
  return course;
}

export async function listCourses(): Promise<Course[]> {
  await ensureRoot();
  const entries = await fs.readdir(ROOT);
  const courses: Course[] = [];
  for (const entry of entries) {
    if (!entry.endsWith(".json")) continue;
    const parsed = Course.safeParse(
      JSON.parse(await fs.readFile(path.join(ROOT, entry), "utf8")),
    );
    if (parsed.success) courses.push(parsed.data);
  }
  return courses.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getCourse(id: string): Promise<Course | null> {
  await ensureRoot();
  try {
    const raw = await fs.readFile(file(id), "utf8");
    const parsed = Course.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function saveCourse(course: Course): Promise<Course> {
  // Validating on write means a malformed autosave never corrupts a project.
  const parsed = Course.parse({ ...course, updatedAt: new Date().toISOString() });
  return write(parsed);
}

export async function createCourse(course: Course): Promise<Course> {
  return write(Course.parse(course));
}

export async function deleteCourse(id: string): Promise<void> {
  try {
    await fs.unlink(file(id));
  } catch {
    /* already gone */
  }
}
