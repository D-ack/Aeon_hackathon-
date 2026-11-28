import "server-only";
import { db } from "./db";

export const WEAK = 50;
export const STRONG = 75;

/** Per-topic score (0..100) for one submitted attempt. */
export function topicScores(answers: { score: number; question: { topic: string } }[]) {
  const m = new Map<string, { got: number; total: number }>();
  for (const a of answers) {
    const t = m.get(a.question.topic) ?? { got: 0, total: 0 };
    t.got += a.score;
    t.total += 1;
    m.set(a.question.topic, t);
  }
  return [...m.entries()].map(([topic, s]) => ({ topic, score: (s.got / s.total) * 100 }));
}

/**
 * Rebuild TopicMastery for a student from every submitted attempt, oldest first.
 * Mastery is recency-weighted: new = 0.6 * latest + 0.4 * previous, so improvement shows quickly.
 * Cheap at MVP scale and always consistent, so it simply runs after each exam.
 */
export async function recomputeMastery(userId: string) {
  const attempts = await db.attempt.findMany({
    where: { userId, submittedAt: { not: null } },
    orderBy: { submittedAt: "asc" },
    include: { set: { select: { courseId: true } }, answers: { include: { question: { select: { topic: true } } } } },
  });
  const state = new Map<string, { courseKey: string; topic: string; mastery: number; attempts: number; lastScore: number }>();
  for (const a of attempts) {
    const courseKey = a.set.courseId ?? "none";
    for (const { topic, score } of topicScores(a.answers)) {
      const k = `${courseKey}::${topic}`;
      const prev = state.get(k);
      state.set(k, {
        courseKey,
        topic,
        mastery: prev ? 0.6 * score + 0.4 * prev.mastery : score,
        attempts: (prev?.attempts ?? 0) + 1,
        lastScore: score,
      });
    }
  }
  await db.$transaction([
    db.topicMastery.deleteMany({ where: { userId } }),
    db.topicMastery.createMany({
      data: [...state.values()].map((s) => ({ userId, ...s, mastery: Math.round(s.mastery * 10) / 10 })),
    }),
  ]);
}

/** Chronological per-topic scores, for "improvement over time" sparklines. */
export async function topicHistory(userId: string) {
  const attempts = await db.attempt.findMany({
    where: { userId, submittedAt: { not: null } },
    orderBy: { submittedAt: "asc" },
    include: { set: { select: { courseId: true } }, answers: { include: { question: { select: { topic: true } } } } },
  });
  const hist = new Map<string, number[]>();
  for (const a of attempts) {
    for (const { topic, score } of topicScores(a.answers)) {
      const k = `${a.set.courseId ?? "none"}::${topic}`;
      hist.set(k, [...(hist.get(k) ?? []), Math.round(score)]);
    }
  }
  return hist;
}
