import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseList } from "@/lib/utils";
import { ExamRunner } from "@/components/practise/exam-runner";

export const metadata = { title: "Exam" };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const attempt = await db.attempt.findFirst({
    where: { id, userId: user.id },
    include: { set: { include: { questions: { orderBy: { order: "asc" } } } } },
  });
  if (!attempt) notFound();
  if (attempt.submittedAt) redirect(`/practise/attempts/${attempt.id}/results`);

  // Never send answers, key points or explanations to the browser during an exam.
  const questions = attempt.set.questions.map((q) => ({
    id: q.id,
    topic: q.topic,
    text: q.text,
    options: q.options ? parseList(q.options) : null,
  }));

  return (
    <ExamRunner attemptId={attempt.id} title={attempt.set.title} deadline={attempt.deadline.getTime()} questions={questions} />
  );
}
