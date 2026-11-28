"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { generateQuestions } from "@/lib/questions";
import { WEAK } from "@/lib/mastery";
import type { FormState } from "./auth";

/** Build a fresh quiz on the student's weakest topics (or one topic) and jump straight into the exam. */
export async function practiseWeak(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const onlyTopic = String(fd.get("topic") || "");
  const onlyCourse = String(fd.get("courseKey") || "");

  const rows = await db.topicMastery.findMany({
    where: { userId: user.id, courseKey: { not: "none" }, ...(onlyCourse ? { courseKey: onlyCourse } : {}) },
    orderBy: { mastery: "asc" },
  });
  const pool = onlyTopic ? rows.filter((r) => r.topic === onlyTopic) : rows.filter((r) => r.mastery < WEAK);
  const targets = (pool.length ? pool : rows).slice(0, 3);
  if (!targets.length) return { error: "Take a practice exam first so AEON can find your weak topics." };

  const courseKey = targets[0].courseKey;
  const topics = targets.filter((t) => t.courseKey === courseKey).map((t) => t.topic);
  const course = await db.course.findFirst({
    where: { id: courseKey, userId: user.id },
    include: { documents: { where: { status: "extracted" } }, topics: { orderBy: { order: "asc" } } },
  });
  if (!course || !course.documents.length) return { error: "Upload notes for this course to practise it." };

  // Reuse questions already saved for these topics before asking the AI for new ones.
  const want = Math.max(5, topics.length * 2);
  const saved = await db.question.findMany({
    where: { topic: { in: topics }, options: { not: null }, set: { userId: user.id, courseId: course.id } },
    select: { topic: true, text: true, options: true, answer: true, keyPoints: true, explanation: true },
  });
  const seen = new Set<string>();
  const reuse = saved.filter((q) => !seen.has(q.text) && seen.add(q.text)).sort(() => Math.random() - 0.5).slice(0, want);
  const generated = reuse.length >= want
    ? null
    : await generateQuestions({
    mode: "mcq",
    difficulty: "medium",
    count: want,
    courseLabel: `${course.code} - ${course.title}`,
    notes: course.documents.map((d) => d.text).join("\n\n"),
    topics: [...new Set([...topics, ...course.topics.map((t) => t.title)])],
    focusTopic: topics.join("; "),
  });
  const questions = generated
    ? generated.questions.map((q) => ({
        topic: q.topic,
        text: q.text,
        options: q.options ? JSON.stringify(q.options) : null,
        answer: q.answer,
        keyPoints: JSON.stringify(q.keyPoints),
        explanation: q.explanation,
      }))
    : reuse;
  if (!questions.length) return { error: "Couldn't build questions right now. Try again." };

  const set = await db.questionSet.create({
    data: {
      userId: user.id,
      courseId: course.id,
      title: `🎯 ${course.code} · ${topics.length === 1 ? topics[0] : "Weak topics"}`,
      mode: "mcq",
      difficulty: "medium",
      source: "ai",
      scope: topics.join("; "),
      timeLimit: questions.length,
      questions: {
        create: questions.map((q, i) => ({
          order: i,
          topic: topics.includes(q.topic) ? q.topic : topics[i % topics.length],
          text: q.text,
          options: q.options,
          answer: q.answer,
          keyPoints: q.keyPoints,
          explanation: q.explanation,
        })),
      },
    },
  });
  const attempt = await db.attempt.create({
    data: { userId: user.id, setId: set.id, total: questions.length, deadline: new Date(Date.now() + set.timeLimit * 60_000) },
  });
  revalidatePath("/practise");
  redirect(`/practise/attempts/${attempt.id}`);
}

export async function toggleVideo(videoId: string, topic: string, completed: boolean) {
  const user = await requireUser();
  if (completed) {
    await db.videoProgress.upsert({
      where: { userId_videoId: { userId: user.id, videoId } },
      create: { userId: user.id, videoId, topic, completed: true },
      update: { completed: true },
    });
  } else {
    await db.videoProgress.deleteMany({ where: { userId: user.id, videoId } });
  }
  revalidatePath("/weak-topics");
}
