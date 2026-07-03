import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "../..");

const defaultCoursePath = path.join(projectRoot, "kb", "course-a1.json");

export async function loadCourse(coursePath = defaultCoursePath) {
  const raw = await readFile(coursePath, "utf8");
  const course = JSON.parse(raw);

  if (!Array.isArray(course.lessons) || course.lessons.length === 0) {
    throw new Error("Course has no lessons.");
  }

  for (const lesson of course.lessons) {
    for (const field of ["vocab", "frames", "drills"]) {
      if (!Array.isArray(lesson[field]) || lesson[field].length === 0) {
        throw new Error(`Lesson ${lesson.id} is missing ${field}.`);
      }
    }
    if (!lesson.chat || !lesson.recap) {
      throw new Error(`Lesson ${lesson.id} is missing chat or recap.`);
    }
  }

  return course;
}
