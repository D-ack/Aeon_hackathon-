"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { generateQuestions } from "@/lib/questions";
import type { FormState } from "./auth";

type Q = { topic: string; text: string; options: string | null; answer: string; keyPoints: string; explanation: string };

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);

async function courseFor(userId: string, courseId: string) {
  return db.course.findFirst({
    where: { id: courseId, userId },
    include: { documents: { where: { status: "extracted" } }, topics: { orderBy: { order: "asc" } } },
  });
}

/** Create a one-off set from existing questions and open an attempt on it. */
async function launch(opts: {
  userId: string;
  courseId: string | null;
  title: string;
  source: string;
  kind: "lesson" | "challenge" | "test";
  questions: Q[];
  timeLimit: number;
  scope?: string | null;
}) {
  const set = await db.questionSet.create({
    data: {
      userId: opts.userId,
      courseId: opts.courseId,
      title: opts.title,
      mode: "mcq",
      difficulty: "medium",
      source: opts.source,
      scope: opts.scope ?? null,
      timeLimit: opts.timeLimit,
      questions: { create: opts.questions.map((q, i) => ({ ...q, order: i })) },
    },
  });
  const attempt = await db.attempt.create({
    data: {
      userId: opts.userId,
      setId: set.id,
      total: opts.questions.length,
      kind: opts.kind,
      deadline: new Date(Date.now() + opts.timeLimit * 60_000),
    },
  });
  return attempt.id;
}

/** Bite-sized Duolingo-style lesson on one topic (5 MCQs). Reuses a cached lesson set, else AI writes one. */
export async function startLesson(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const course = await courseFor(user.id, String(fd.get("courseId")));
  if (!course) return { error: "Course not found" };
  const topic = String(fd.get("topic") || "");

  let set = await db.questionSet.findFirst({
    where: { userId: user.id, courseId: course.id, source: "lesson", scope: topic },
    include: { questions: true },
  });
  if (!set || set.questions.length < 3) {
    if (!course.documents.length) return { error: "Upload notes for this course first." };
    const { questions } = await generateQuestions({
      mode: "mcq",
      difficulty: "easy",
      count: 5,
      courseLabel: `${course.code} - ${course.title}`,
      notes: course.documents.map((d) => d.text).join("\n\n"),
      topics: [topic],
      focusTopic: topic,
    });
    if (!questions.length) return { error: "Couldn't create this lesson right now. Try again." };
    set = await db.questionSet.create({
      data: {
        userId: user.id,
        courseId: course.id,
        title: `${course.code} · ${topic}`,
        mode: "mcq",
        difficulty: "easy",
        source: "lesson",
        scope: topic,
        timeLimit: 30,
        questions: {
          create: questions.map((q, i) => ({
            order: i,
            topic,
            text: q.text,
            options: JSON.stringify(q.options),
            answer: q.answer,
            keyPoints: "[]",
            explanation: q.explanation,
          })),
        },
      },
      include: { questions: true },
    });
  }
  const attempt = await db.attempt.create({
    data: { userId: user.id, setId: set.id, total: set.questions.length, kind: "lesson", deadline: new Date(Date.now() + 30 * 60_000) },
  });
  redirect(`/learn/${attempt.id}`);
}

async function poolFor(userId: string, courseId: string, topics?: string[]) {
  const qs = await db.question.findMany({
    where: {
      options: { not: null },
      set: { userId, courseId, source: { in: ["lesson", "past", "bank"] } },
      ...(topics ? { topic: { in: topics } } : {}),
    },
  });
  // de-duplicate by text
  const seen = new Set<string>();
  return qs.filter((q) => !seen.has(q.text) && seen.add(q.text));
}

const strip = (q: Q) => ({ topic: q.topic, text: q.text, options: q.options, answer: q.answer, keyPoints: q.keyPoints, explanation: q.explanation });

/** Checkpoint: mixed review of every topic up to this point in the path (Duolingo-style, 8 questions). */
export async function startCheckpoint(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const course = await courseFor(user.id, String(fd.get("courseId")));
  if (!course) return { error: "Course not found" };
  const upTo = Number(fd.get("upTo") || course.topics.length);
  const topics = course.topics.slice(0, upTo).map((t) => t.title);
  const pool = await poolFor(user.id, course.id, topics);
  if (pool.length < 4) return { error: "Finish a few lessons first to unlock this checkpoint." };
  const id = await launch({
    userId: user.id,
    courseId: course.id,
    title: `🏁 ${course.code} · Checkpoint ${Math.ceil(upTo / 4)}`,
    source: "checkpoint",
    kind: "lesson",
    questions: shuffle(pool).slice(0, 8).map(strip),
    timeLimit: 30,
  });
  redirect(`/learn/${id}`);
}

/** Coursera-style graded course test: timed, 10 questions across the whole course, 70% to pass. */
export async function startCourseTest(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const course = await courseFor(user.id, String(fd.get("courseId")));
  if (!course) return { error: "Course not found" };
  let pool: Q[] = (await poolFor(user.id, course.id)).map(strip);
  if (pool.length < 6) {
    if (!course.documents.length) return { error: "Upload notes for this course first." };
    const { questions } = await generateQuestions({
      mode: "mcq",
      difficulty: "medium",
      count: 10,
      courseLabel: `${course.code} - ${course.title}`,
      notes: course.documents.map((d) => d.text).join("\n\n"),
      topics: course.topics.map((t) => t.title),
    });
    pool = questions.map((q) => ({ topic: q.topic, text: q.text, options: JSON.stringify(q.options), answer: q.answer, keyPoints: "[]", explanation: q.explanation }));
    // Save them once so later tests, checkpoints and challenges reuse them instead of calling the AI again.
    if (pool.length)
      await db.questionSet.create({
        data: {
          userId: user.id,
          courseId: course.id,
          title: `${course.code} · Question bank`,
          mode: "mcq",
          difficulty: "medium",
          source: "bank",
          scope: "course-test",
          timeLimit: 12,
          questions: { create: pool.map((q, i) => ({ ...q, order: i })) },
        },
      });
  }
  // spread across topics: round-robin by topic
  const byTopic = new Map<string, Q[]>();
  for (const q of shuffle(pool)) byTopic.set(q.topic, [...(byTopic.get(q.topic) ?? []), q]);
  const picked: Q[] = [];
  while (picked.length < 10 && [...byTopic.values()].some((l) => l.length)) {
    for (const l of byTopic.values()) if (l.length && picked.length < 10) picked.push(l.shift()!);
  }
  const id = await launch({
    userId: user.id,
    courseId: course.id,
    title: `📝 ${course.code} · Course test`,
    source: "test",
    kind: "test",
    questions: picked,
    timeLimit: 12,
  });
  redirect(`/practise/attempts/${id}`);
}

/** Daily challenge: 5 quick questions from today's/weakest topics across all courses. */
export async function startDailyChallenge(_: FormState, _fd: FormData): Promise<FormState> {
  void _fd;
  const user = await requireUser();
  const weak = await db.topicMastery.findMany({ where: { userId: user.id, courseKey: { not: "none" } }, orderBy: { mastery: "asc" }, take: 5 });
  let pool = await db.question.findMany({
    where: {
      options: { not: null },
      set: { userId: user.id, source: { in: ["lesson", "past", "bank"] } },
      ...(weak.length ? { topic: { in: weak.map((w) => w.topic) } } : {}),
    },
  });
  if (pool.length < 5) pool = await db.question.findMany({ where: { options: { not: null }, set: { userId: user.id } }, take: 50 });
  if (pool.length < 3) return { error: "Add a course with notes to unlock daily challenges." };
  const id = await launch({
    userId: user.id,
    courseId: null,
    title: "⚡ Daily challenge",
    source: "challenge",
    kind: "challenge",
    questions: shuffle(pool).slice(0, 5).map(strip),
    timeLimit: 10,
  });
  redirect(`/learn/${id}`);
}
