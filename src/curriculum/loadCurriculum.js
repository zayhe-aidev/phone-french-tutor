import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "../..");

const chapterGroups = [
  { kind: "topic", directory: "topics" },
  { kind: "practice", directory: "practice" }
];

export async function loadCurriculum(root = path.join(projectRoot, "kb")) {
  const chapters = [];

  for (const group of chapterGroups) {
    const directory = path.join(root, group.directory);
    const files = await readdir(directory);

    for (const file of files.filter((name) => name.endsWith(".md")).sort()) {
      const absolutePath = path.join(directory, file);
      const markdown = await readFile(absolutePath, "utf8");
      chapters.push(parseChapter({
        id: file.replace(/\.md$/, ""),
        kind: group.kind,
        relativePath: path.relative(projectRoot, absolutePath),
        markdown
      }));
    }
  }

  return {
    chapters,
    byId: new Map(chapters.map((chapter) => [chapter.id, chapter]))
  };
}

export function parseChapter({ id, kind, relativePath, markdown }) {
  const title = markdown.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? id;
  const sections = parseSections(markdown);

  return {
    id,
    kind,
    title,
    relativePath,
    goal: firstParagraph(sections.get("Goal")),
    corePhrases: listItems(sections.get("Core Phrases")),
    practicePrompts: listItems(sections.get("Practice Prompts")),
    commonMistakes: listItems(sections.get("Common Mistakes")),
    markdown
  };
}

function parseSections(markdown) {
  const sections = new Map();
  const headingPattern = /^##\s+(.+)$/gm;
  const matches = [...markdown.matchAll(headingPattern)];

  for (let index = 0; index < matches.length; index += 1) {
    const heading = matches[index][1].trim();
    const start = matches[index].index + matches[index][0].length;
    const end = matches[index + 1]?.index ?? markdown.length;
    sections.set(heading, markdown.slice(start, end).trim());
  }

  return sections;
}

function listItems(section = "") {
  return section
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*-\s+(.+)$/)?.[1]?.trim())
    .filter(Boolean);
}

function firstParagraph(section = "") {
  return section
    .split(/\r?\n\s*\r?\n/)
    .map((part) => part.trim())
    .find(Boolean) ?? "";
}

