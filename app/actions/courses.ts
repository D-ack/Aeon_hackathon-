"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { extractText } from "@/lib/extract";
import { readExamDates, rebuildTopics } from "@/lib/topics";
import type { AiImage } from "@/lib/ai";
import type { FormState } from "./auth";

const MAX_BYTES = 15 * 1024 * 1024;

async function ownCourse(courseId: string) {
  const user = await requireUser();
  const course = await db.course.findFirst({ where: { id: courseId, userId: user.id } });
  if (!course) throw new Error("Course not found");
  return { user, course };
}

function refresh(courseId?: string) {
  revalidatePath("/home");
  revalidatePath("/courses");
  if (courseId) revalidatePath(`/courses/${courseId}`);
}

/* ---------- courses ---------- */

export async function addCourse(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const code = String(fd.get("code") || "").trim().toUpperCase();
  const title = String(fd.get("title") || "").trim();
  if (!code || !title) return { error: "Enter a course code and title." };
  const course = await db.course.create({ data: { userId: user.id, code, title } });
  refresh();
  redirect(`/courses/${course.id}`);
}

export async function updateCourse(_: FormState, fd: FormData): Promise<FormState> {
  const { course } = await ownCourse(String(fd.get("courseId")));
  const code = String(fd.get("code") || "").trim().toUpperCase();
  const title = String(fd.get("title") || "").trim();
  if (!code || !title) return { error: "Code and title are required." };
  await db.course.update({ where: { id: course.id }, data: { code, title } });
  refresh(course.id);
  return { ok: "Course updated." };
}

export async function deleteCourse(fd: FormData) {
  const { course } = await ownCourse(String(fd.get("courseId")));
  await db.course.delete({ where: { id: course.id } });
  refresh();
  redirect("/courses");
}

/* ---------- exam dates ---------- */

export async function setExamDate(_: FormState, fd: FormData): Promise<FormState> {
  const { course } = await ownCourse(String(fd.get("courseId")));
  const date = String(fd.get("date") || "");
  const time = String(fd.get("time") || "09:00");
  const venue = String(fd.get("venue") || "").trim() || null;
  const examDate = date ? new Date(`${date}T${time}:00`) : null;
  if (examDate && isNaN(examDate.getTime())) return { error: "Invalid date." };
  await db.course.update({ where: { id: course.id }, data: { examDate, examVenue: venue } });
  refresh(course.id);
  return { ok: examDate ? "Exam date saved." : "Exam date cleared." };
}

/** Upload a timetable/calendar (PDF, Word, text or photo). AI reads dates for ALL the student's courses. */
export async function uploadCalendar(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file or photo first." };
  if (file.size > MAX_BYTES) return { error: "File is over 15 MB." };
  const courses = await db.course.findMany({ where: { userId: user.id } });
  if (!courses.length) return { error: "Add your courses first." };

  const buf = Buffer.from(await file.arrayBuffer());
  let input: { text?: string; image?: AiImage };
  if (file.type.startsWith("image/")) {
    input = { image: { mediaType: file.type || "image/jpeg", base64: buf.toString("base64") } };
  } else {
    try {
      input = { text: await extractText(buf, file.type, file.name) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "Could not read file." };
    }
  }

  const { exams, source } = await readExamDates(input, courses.map((c) => c.code));
  const norm = (s: string) => s.replace(/\s+/g, "").toUpperCase();
  const found: string[] = [];
  for (const ex of exams) {
    const c = courses.find((c) => norm(c.code) === norm(ex.courseCode));
    if (!c) continue;
    const when = new Date(`${ex.date.slice(0, 10)}T${ex.time && /^\d{1,2}:\d{2}$/.test(ex.time) ? ex.time.padStart(5, "0") : "09:00"}:00`);
    if (isNaN(when.getTime())) continue;
    await db.course.update({ where: { id: c.id }, data: { examDate: when, examVenue: ex.venue ?? c.examVenue } });
    found.push(`${c.code} → ${when.toDateString()}`);
  }
  refresh();
  for (const c of courses) revalidatePath(`/courses/${c.id}`);
  if (!found.length)
    return {
      error:
        source === "offline" && input.image
          ? "Reading photos needs GEMINI_API_KEY. Enter the date manually."
          : "No matching exam dates found. Enter them manually.",
    };
  return { ok: `Found ${found.length} date(s): ${found.join(", ")}` };
}

/* ---------- documents ---------- */

export async function uploadDocument(_: FormState, fd: FormData): Promise<FormState> {
  const { course } = await ownCourse(String(fd.get("courseId")));
  const kind = fd.get("kind") === "scheme" ? "scheme" : "notes";
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { error: "Choose at least one PDF or Word file." };

  let okCount = 0;
  const problems: string[] = [];
  for (const file of files) {
    if (file.size > MAX_BYTES) { problems.push(`${file.name}: over 15 MB`); continue; }
    const doc = await db.document.create({
      data: { courseId: course.id, filename: file.name, kind, mimeType: file.type || "application/octet-stream" },
    });
    try {
      const text = await extractText(Buffer.from(await file.arrayBuffer()), file.type, file.name);
      await db.document.update({
        where: { id: doc.id },
        data: { text, charCount: text.length, status: text.length > 50 ? "extracted" : "empty" },
      });
      if (text.length > 50) okCount++;
      else problems.push(`${file.name}: no readable text (scanned PDF?)`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "extraction failed";
      await db.document.update({ where: { id: doc.id }, data: { status: "failed", error: msg } });
      problems.push(`${file.name}: ${msg}`);
    }
  }

  let topicMsg = "";
  if (okCount) {
    const src = await rebuildTopics(course.id);
    topicMsg = src === "ai" ? " Topics updated by AI." : src === "offline" ? " Topics updated (offline mode)." : "";
  }
  refresh(course.id);
  if (problems.length && !okCount) return { error: problems.join("; ") };
  return { ok: `${okCount} file(s) extracted.${topicMsg}${problems.length ? ` Issues: ${problems.join("; ")}` : ""}` };
}

export async function deleteDocument(fd: FormData) {
  const doc = await db.document.findUnique({ where: { id: String(fd.get("docId")) } });
  if (!doc) return;
  await ownCourse(doc.courseId);
  await db.document.delete({ where: { id: doc.id } });
  refresh(doc.courseId);
}

/* ---------- topics ---------- */

export async function regenerateTopics(_: FormState, fd: FormData): Promise<FormState> {
  const { course } = await ownCourse(String(fd.get("courseId")));
  const src = await rebuildTopics(course.id);
  refresh(course.id);
  if (src === "none") return { error: "Upload notes or a scheme of work first." };
  return { ok: src === "ai" ? "Topics regenerated by AI." : "Topics regenerated (offline mode, add GEMINI_API_KEY for AI)." };
}

async function ownTopic(topicId: string) {
  const topic = await db.topic.findUnique({ where: { id: topicId } });
  if (!topic) throw new Error("Topic not found");
  await ownCourse(topic.courseId);
  return topic;
}

export async function renameTopic(fd: FormData) {
  const topic = await ownTopic(String(fd.get("topicId")));
  const title = String(fd.get("title") || "").trim();
  const weekRaw = String(fd.get("week") || "").trim();
  const week = weekRaw ? Math.max(1, Math.min(20, parseInt(weekRaw, 10) || 1)) : null;
  if (title) await db.topic.update({ where: { id: topic.id }, data: { title, week } });
  refresh(topic.courseId);
}

export async function deleteTopic(fd: FormData) {
  const topic = await ownTopic(String(fd.get("topicId")));
  await db.topic.delete({ where: { id: topic.id } });
  refresh(topic.courseId);
}

export async function addTopic(fd: FormData) {
  const { course } = await ownCourse(String(fd.get("courseId")));
  const title = String(fd.get("title") || "").trim();
  if (!title) return;
  const last = await db.topic.findFirst({ where: { courseId: course.id }, orderBy: { order: "desc" } });
  await db.topic.create({ data: { courseId: course.id, title, order: (last?.order ?? -1) + 1 } });
  refresh(course.id);
}

export async function moveTopic(fd: FormData) {
  const topic = await ownTopic(String(fd.get("topicId")));
  const dir = fd.get("dir") === "up" ? -1 : 1;
  const all = await db.topic.findMany({ where: { courseId: topic.courseId }, orderBy: { order: "asc" } });
  const i = all.findIndex((t) => t.id === topic.id);
  const j = i + dir;
  if (j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  await db.$transaction(all.map((t, idx) => db.topic.update({ where: { id: t.id }, data: { order: idx } })));
  refresh(topic.courseId);
}
