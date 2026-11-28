"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { generateQuestions, gradeAnswers, snapQuiz, type Difficulty, type GenQuestion, type Mode } from "@/lib/questions";
import { recomputeMastery } from "@/lib/mastery";
import { addActivity, getStats, xpFor } from "@/lib/gamify";
import type { FormState } from "./auth";

async function ownSet(setId: string) {
  const user = await requireUser();
  const set = await db.questionSet.findFirst({ where: { id: setId, userId: user.id } });
  if (!set) throw new Error("Question set not found");
  return { user, set };
}

function questionRows(qs: GenQuestion[]) {
  return qs.map((q, i) => ({
    order: i,
    topic: q.topic,
    text: q.text,
    options: q.options ? JSON.stringify(q.options) : null,
    answer: q.answer,
    keyPoints: JSON.stringify(q.keyPoints),
    explanation: q.explanation,
  }));
}

/* ---------- build ---------- */

export async function createSet(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const mode: Mode = fd.get("mode") === "qa" ? "qa" : "mcq";
  const difficulty = (["easy", "medium", "hard"].includes(String(fd.get("difficulty"))) ? fd.get("difficulty") : "medium") as Difficulty;
  const count = Math.min(20, Math.max(3, Number(fd.get("count")) || 10));
  const timeLimit = Math.min(120, Math.max(1, Number(fd.get("timeLimit")) || count));
  const course = await db.course.findFirst({
    where: { id: String(fd.get("courseId")), userId: user.id },
    include: { documents: { where: { status: "extracted" } }, topics: { orderBy: { order: "asc" } } },
  });
  if (!course) return { error: "Choose a course." };
  const notes = course.documents.map((d) => d.text).join("\n\n");
  if (notes.length < 100) return { error: `Upload notes for ${course.code} first — AEON builds questions from them.` };
  const scopeId = String(fd.get("scope") || "all");
  const focus = course.topics.find((t) => t.id === scopeId)?.title ?? null;

  const { source, questions } = await generateQuestions({
    mode,
    difficulty,
    count,
    courseLabel: `${course.code} - ${course.title}`,
    notes,
    topics: course.topics.map((t) => t.title),
    focusTopic: focus,
  });
  if (!questions.length) return { error: "Couldn't build questions from these notes. Try another topic or upload more notes." };

  const set = await db.questionSet.create({
    data: {
      userId: user.id,
      courseId: course.id,
      title: `${course.code} · ${focus ?? "Whole course"}`,
      mode,
      difficulty,
      source: "ai",
      scope: focus,
      timeLimit,
      questions: { create: questionRows(questions) },
    },
  });
  revalidatePath("/practise");
  redirect(`/practise/sets/${set.id}?fresh=${source}`);
}

/* ---------- review / edit ---------- */

export async function updateQuestion(_: FormState, fd: FormData): Promise<FormState> {
  const q = await db.question.findUnique({ where: { id: String(fd.get("questionId")) } });
  if (!q) return { error: "Question not found" };
  await ownSet(q.setId);
  const text = String(fd.get("text") || "").trim();
  if (!text) return { error: "Question text is required." };
  const data: Record<string, string | null> = {
    text,
    topic: String(fd.get("topic") || q.topic).trim() || q.topic,
    explanation: String(fd.get("explanation") || "").trim(),
  };
  if (q.options) {
    const options = [0, 1, 2, 3].map((i) => String(fd.get(`option${i}`) || "").trim());
    if (options.some((o) => !o)) return { error: "All four options are required." };
    data.options = JSON.stringify(options);
    data.answer = String(Math.min(3, Math.max(0, Number(fd.get("answerIndex")) || 0)));
  } else {
    data.answer = String(fd.get("answer") || "").trim();
    data.keyPoints = JSON.stringify(
      String(fd.get("keyPoints") || "").split("\n").map((s) => s.trim()).filter(Boolean)
    );
  }
  await db.question.update({ where: { id: q.id }, data });
  revalidatePath(`/practise/sets/${q.setId}`);
  return { ok: "Question saved." };
}

export async function deleteQuestion(fd: FormData) {
  const q = await db.question.findUnique({ where: { id: String(fd.get("questionId")) } });
  if (!q) return;
  await ownSet(q.setId);
  await db.question.delete({ where: { id: q.id } });
  revalidatePath(`/practise/sets/${q.setId}`);
}

export async function updateSetMeta(_: FormState, fd: FormData): Promise<FormState> {
  const { set } = await ownSet(String(fd.get("setId")));
  const title = String(fd.get("title") || "").trim() || set.title;
  const timeLimit = Math.min(180, Math.max(1, Number(fd.get("timeLimit")) || set.timeLimit));
  await db.questionSet.update({ where: { id: set.id }, data: { title, timeLimit } });
  revalidatePath(`/practise/sets/${set.id}`);
  revalidatePath("/practise");
  return { ok: "Saved." };
}

export async function deleteSet(fd: FormData) {
  const { set } = await ownSet(String(fd.get("setId")));
  await db.questionSet.delete({ where: { id: set.id } });
  revalidatePath("/practise");
  redirect("/practise");
}

/* ---------- exam ---------- */

export async function startAttempt(fd: FormData) {
  const { user, set } = await ownSet(String(fd.get("setId")));
  const total = await db.question.count({ where: { setId: set.id } });
  if (!total) redirect(`/practise/sets/${set.id}`);
  const lessonLike = ["lesson", "checkpoint", "challenge"].includes(set.source);
  const attempt = await db.attempt.create({
    data: {
      userId: user.id,
      setId: set.id,
      total,
      kind: lessonLike ? (set.source === "challenge" ? "challenge" : "lesson") : set.source === "test" ? "test" : "exam",
      deadline: new Date(Date.now() + set.timeLimit * 60_000),
    },
  });
  redirect(lessonLike ? `/learn/${attempt.id}` : `/practise/attempts/${attempt.id}`);
}

export async function submitAttempt(
  attemptId: string,
  payload: { answers: Record<string, string>; flagged: string[]; auto: boolean }
): Promise<{ error?: string; url?: string; xp?: number; score?: number; correct?: number; total?: number; streak?: number; todayXp?: number; dailyGoal?: number }> {
  const user = await requireUser();
  const attempt = await db.attempt.findFirst({
    where: { id: attemptId, userId: user.id },
    include: { set: { include: { questions: { orderBy: { order: "asc" } } } } },
  });
  if (!attempt) return { error: "Attempt not found" };
  const url = `/practise/attempts/${attempt.id}/results`;
  if (attempt.submittedAt) return { url };

  const qs = attempt.set.questions;
  const qa = qs.filter((q) => !q.options);
  const grades = qa.length
    ? await gradeAnswers(
        qa.map((q) => ({
          id: q.id,
          question: q.text,
          keyPoints: JSON.parse(q.keyPoints) as string[],
          modelAnswer: q.answer,
          response: payload.answers[q.id] ?? "",
        }))
      )
    : {};

  let points = 0;
  let correct = 0;
  const rows = qs.map((q) => {
    const response = payload.answers[q.id] ?? "";
    const flagged = payload.flagged.includes(q.id);
    if (q.options) {
      const ok = response !== "" && response === q.answer;
      if (ok) { points += 1; correct += 1; }
      return { attemptId: attempt.id, questionId: q.id, response, correct: ok, score: ok ? 1 : 0, flagged };
    }
    const g = grades[q.id];
    points += g.score;
    if (g.score >= 0.6) correct += 1;
    return {
      attemptId: attempt.id,
      questionId: q.id,
      response,
      correct: g.score >= 0.6,
      score: g.score,
      hits: JSON.stringify(g.hits),
      misses: JSON.stringify(g.misses),
      feedback: g.feedback,
      flagged,
    };
  });

  await db.$transaction([
    db.attemptAnswer.createMany({ data: rows }),
    db.attempt.update({
      where: { id: attempt.id },
      data: {
        submittedAt: new Date(),
        autoSubmit: payload.auto,
        correct,
        total: qs.length,
        score: qs.length ? Math.round((points / qs.length) * 1000) / 10 : 0,
        xp: xpFor(attempt.kind, correct, qs.length),
      },
    }),
  ]);
  const xp = xpFor(attempt.kind, correct, qs.length);
  await addActivity(user.id, xp, attempt.kind !== "exam");
  await recomputeMastery(user.id);
  const stats = await getStats(user.id);
  revalidatePath("/practise");
  revalidatePath("/home");
  revalidatePath("/weak-topics");
  revalidatePath("/analytics");
  if (attempt.set.courseId) revalidatePath(`/courses/${attempt.set.courseId}`);
  return {
    url,
    xp,
    correct,
    total: qs.length,
    score: qs.length ? Math.round((points / qs.length) * 100) : 0,
    streak: stats.streak,
    todayXp: stats.todayXp,
    dailyGoal: stats.dailyGoal,
  };
}

/* ---------- snap & quiz ---------- */

export async function snapAndQuiz(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Take or choose a photo first." };
  if (!file.type.startsWith("image/")) return { error: "That isn't an image. Use a photo (JPG or PNG)." };
  if (file.size > 12 * 1024 * 1024) return { error: "Photo is over 12 MB." };
  const courseId = String(fd.get("courseId") || "") || null;
  const course = courseId ? await db.course.findFirst({ where: { id: courseId, userId: user.id } }) : null;

  const result = await snapQuiz({ mediaType: file.type, base64: Buffer.from(await file.arrayBuffer()).toString("base64") });
  if (!result || !result.questions.length)
    return { error: "Couldn't read that photo. Try a clearer, well-lit shot (Snap & Quiz needs GEMINI_API_KEY)." };

  const set = await db.questionSet.create({
    data: {
      userId: user.id,
      courseId: course?.id ?? null,
      title: `📸 ${result.title}`,
      mode: "mcq",
      difficulty: "medium",
      source: "snap",
      scope: result.summary || null,
      timeLimit: 5,
      questions: { create: questionRows(result.questions) },
    },
  });
  const attempt = await db.attempt.create({
    data: { userId: user.id, setId: set.id, total: result.questions.length, deadline: new Date(Date.now() + 5 * 60_000) },
  });
  revalidatePath("/practise");
  redirect(`/practise/attempts/${attempt.id}`);
}
