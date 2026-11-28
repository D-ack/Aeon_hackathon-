import "server-only";
import { z } from "zod";
import { db } from "./db";
import { askJSON, type AiImage } from "./ai";

const MAX_CHARS = 180_000; // ~45k tokens per course, plenty for lecture notes

const TopicList = z.object({
  topics: z
    .array(
      z.object({
        title: z.string().min(2).max(120),
        week: z.number().int().min(1).max(20).nullable().optional(),
        summary: z.string().max(300).optional(),
      })
    )
    .min(1)
    .max(30),
});

/** Re-extract topics for a course from all its uploaded documents. Returns source used. */
export async function rebuildTopics(courseId: string): Promise<"ai" | "offline" | "none"> {
  const course = await db.course.findUniqueOrThrow({
    where: { id: courseId },
    include: { documents: { where: { status: "extracted" } } },
  });
  const notes = course.documents.filter((d) => d.kind === "notes");
  const scheme = course.documents.filter((d) => d.kind === "scheme");
  if (notes.length + scheme.length === 0) return "none";

  const notesText = notes.map((d) => `### ${d.filename}\n${d.text}`).join("\n\n").slice(0, MAX_CHARS);
  const schemeText = scheme.map((d) => d.text).join("\n\n").slice(0, 40_000);

  const current = await db.topic.findMany({ where: { courseId }, orderBy: { order: "asc" }, select: { title: true } });
  const keepTitles = current.length
    ? "\nThe course already has these topics. When a topic still applies, reuse its title EXACTLY (same spelling and punctuation) so saved lessons are kept:\n" +
      current.map((t) => `- ${t.title}`).join("\n") +
      "\n"
    : "";

  let topics: z.infer<typeof TopicList>["topics"] | null = null;
  const ai = await askJSON({
    system:
      "You are AEON, a study planner for African university and polytechnic students. You split course material into clear, exam-relevant topics.",
    prompt: `Course: ${course.code} - ${course.title}

Split this course into 6-15 study topics in teaching order. ${
      schemeText
        ? "A scheme of work is provided: map each topic to the week number it is taught."
        : "No scheme of work: estimate a sensible week number (1-13) for each topic."
    }
Each topic: short title (max 8 words), week number, one-sentence summary.${keepTitles}

JSON shape: {"topics":[{"title":"...","week":1,"summary":"..."}]}

${schemeText ? `SCHEME OF WORK:\n${schemeText}\n\n` : ""}LECTURE NOTES:\n${notesText || "(none uploaded yet, use the scheme of work only)"}`,
    schema: TopicList,
  });
  if (ai) topics = ai.topics;
  const source = topics ? "ai" : "offline";
  if (!topics) topics = offlineTopics(schemeText || notesText);

  // Upsert by title so topics that survive a rebuild keep their id and saved lesson.
  const existing = await db.topic.findMany({ where: { courseId }, select: { id: true, title: true } });
  const key = (s: string) => s.trim().toLowerCase();
  const byTitle = new Map(existing.map((t) => [key(t.title), t.id]));
  const keep = new Set<string>();
  const ops = topics.map((t, i) => {
    const data = { title: t.title, week: t.week ?? null, summary: t.summary ?? null, order: i };
    const id = byTitle.get(key(t.title));
    if (id && !keep.has(id)) {
      keep.add(id);
      return db.topic.update({ where: { id }, data });
    }
    return db.topic.create({ data: { courseId, ...data } });
  });
  await db.$transaction([
    db.topic.deleteMany({ where: { courseId, id: { notIn: [...keep] } } }),
    ...ops,
  ]);
  return source;
}

/** No-AI fallback: pick heading-like lines ("Week 3: ...", "1. Intro", "CHAPTER TWO ..."). */
export function offlineTopics(text: string) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  type Found = { title: string; week: number | null; summary?: string };
  const byWeek: Found[] = [], numbered: Found[] = [], caps: Found[] = [];
  for (const line of lines) {
    if (line.length > 80 || line.length < 4) continue;
    const w = line.match(/^week\s*(\d{1,2})\s*[:.\-–]\s*(.+)$/i);
    const n = line.match(/^(?:chapter|unit|module|topic)?\s*(\d{1,2})[.):]\s+([A-Za-z].+)$/i);
    if (w) byWeek.push({ title: w[2], week: Number(w[1]) });
    else if (n) numbered.push({ title: n[2], week: null });
    else if (/^[A-Z][A-Z0-9 ,&\-:()]{5,}$/.test(line))
      caps.push({ title: line.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()), week: null });
  }
  // prefer the most structured heading style that gives at least 3 topics
  const best = [byWeek, numbered, caps].find((list) => list.length >= 3);
  if (best) {
    const seen = new Set<string>();
    return best
      .map((t) => ({ ...t, title: t.title.replace(/[.:\s]+$/, "") }))
      .filter((t) => !seen.has(t.title.toLowerCase()) && seen.add(t.title.toLowerCase()))
      .slice(0, 15)
      .map((t, i) => ({ ...t, week: t.week ?? i + 1 }));
  }
  // last resort: split into equal parts named by their first words
  const chunks = 6;
  const size = Math.ceil(lines.length / chunks) || 1;
  return Array.from({ length: chunks }, (_, i) => {
    const first = lines[i * size] ?? `Part ${i + 1}`;
    return { title: first.split(/\s+/).slice(0, 6).join(" "), week: i * 2 + 1 };
  }).filter((t) => t.title);
}

const DateList = z.object({
  exams: z.array(
    z.object({
      courseCode: z.string(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
      time: z.string().optional().nullable(),
      venue: z.string().optional().nullable(),
    })
  ),
});

/** Read exam dates out of a timetable/calendar (text or photo) and match them to course codes. */
export async function readExamDates(input: { text?: string; image?: AiImage }, courseCodes: string[]) {
  const today = new Date().toISOString().slice(0, 10);
  const ai = await askJSON({
    system: "You read university exam timetables and academic calendars accurately.",
    prompt: `Today is ${today}. Find exam dates for these course codes: ${courseCodes.join(", ")}.
Match codes loosely (ignore spaces and case, e.g. "CSC201" = "CSC 201"). Skip codes you cannot find.
Use ISO dates YYYY-MM-DD and 24h time HH:MM if shown.
JSON shape: {"exams":[{"courseCode":"CSC 201","date":"2026-12-14","time":"09:00","venue":"LT1"}]}
${input.text ? `\nTIMETABLE TEXT:\n${input.text.slice(0, 60_000)}` : ""}`,
    schema: DateList,
    images: input.image ? [input.image] : undefined,
  });
  if (ai) return { source: "ai" as const, exams: ai.exams };
  return { source: "offline" as const, exams: input.text ? offlineDates(input.text, courseCodes) : [] };
}

function offlineDates(text: string, codes: string[]) {
  const norm = (s: string) => s.replace(/\s+/g, "").toUpperCase();
  const out: z.infer<typeof DateList>["exams"] = [];
  for (const line of text.split("\n")) {
    const code = codes.find((c) => norm(line).includes(norm(c)));
    if (!code) continue;
    const iso = line.match(/(\d{4})-(\d{2})-(\d{2})/);
    const dmy = line.match(/(\d{1,2})[/.](\d{1,2})[/.](\d{4})/);
    const date = iso ? iso[0] : dmy ? `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}` : null;
    if (date) out.push({ courseCode: code, date, time: line.match(/\b(\d{1,2}:\d{2})\b/)?.[1] ?? null });
  }
  return out;
}
