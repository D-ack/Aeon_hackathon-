import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseList } from "@/lib/utils";
import { LessonRunner } from "@/components/learn/lesson-runner";

export const metadata = { title: "Lesson" };

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const attempt = await db.attempt.findFirst({
    where: { id, userId: user.id },
    include: { set: { include: { questions: { orderBy: { order: "asc" } } } } },
  });
  if (!attempt) notFound();
  // no server redirect when submitted: saving refreshes this page and the client must keep its celebration screen
  // Lessons are practice with instant feedback, so answers ship with the questions (exams never do).
  const questions = attempt.set.questions
    .filter((q) => q.options)
    .map((q) => ({ id: q.id, topic: q.topic, text: q.text, options: parseList(q.options), answer: Number(q.answer), explanation: q.explanation }));
  return (
    <LessonRunner
      attemptId={attempt.id}
      title={attempt.set.title}
      kind={attempt.kind}
      courseId={attempt.set.courseId}
      questions={questions}
      alreadySubmitted={!!attempt.submittedAt}
    />
  );
}
