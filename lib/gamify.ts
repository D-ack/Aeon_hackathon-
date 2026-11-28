import "server-only";
import { db } from "./db";

/** Local calendar day key, e.g. 2026-11-28 (server runs in the student's timezone for the MVP). */
export function dayKey(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** XP for a finished attempt. Lessons reward speed of learning, tests reward mastery. */
export function xpFor(kind: string, correct: number, total: number) {
  const perfect = total > 0 && correct === total;
  const base = correct * 10;
  const bonus = (perfect ? 20 : 0) + (kind === "test" ? 20 : 0) + (kind === "challenge" ? 15 : 0);
  return base + bonus;
}

export async function addActivity(userId: string, xp: number, lesson: boolean) {
  const day = dayKey();
  await db.dailyActivity.upsert({
    where: { userId_day: { userId, day } },
    create: { userId, day, xp, lessons: lesson ? 1 : 0 },
    update: { xp: { increment: xp }, lessons: { increment: lesson ? 1 : 0 } },
  });
}

/** Current streak: consecutive active days ending today (or yesterday, so it isn't "lost" until tonight). */
export async function getStats(userId: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { dailyGoal: true } });
  const days = await db.dailyActivity.findMany({ where: { userId, xp: { gt: 0 } }, orderBy: { day: "desc" } });
  const set = new Set(days.map((d) => d.day));
  const today = dayKey();
  let streak = 0;
  const cursor = new Date();
  if (!set.has(today)) cursor.setDate(cursor.getDate() - 1);
  while (set.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  const todayRow = days.find((d) => d.day === today);
  const totalXp = days.reduce((s, d) => s + d.xp, 0);
  // last 7 days for the weekly goal strip
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const k = dayKey(d);
    return { day: k, label: d.toLocaleDateString("en-GB", { weekday: "narrow" }), xp: days.find((x) => x.day === k)?.xp ?? 0 };
  });
  let best = 0;
  let run = 0;
  [...set].sort().forEach((k, i, arr) => {
    const prev = i ? new Date(arr[i - 1]) : null;
    const cur = new Date(k);
    run = prev && (cur.getTime() - prev.getTime()) / 864e5 === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return {
    streak,
    bestStreak: Math.max(best, streak),
    activeToday: set.has(today),
    todayXp: todayRow?.xp ?? 0,
    todayLessons: todayRow?.lessons ?? 0,
    dailyGoal: user.dailyGoal,
    weeklyGoal: user.dailyGoal * 5,
    weekXp: week.reduce((s, d) => s + d.xp, 0),
    week,
    totalXp,
    level: Math.floor(totalXp / 250) + 1,
  };
}

export type Badge = { id: string; emoji: string; name: string; desc: string; earned: boolean };

export async function getBadges(userId: string): Promise<Badge[]> {
  const [stats, attempts, mastered] = await Promise.all([
    getStats(userId),
    db.attempt.findMany({ where: { userId, submittedAt: { not: null } }, select: { score: true, kind: true } }),
    db.topicMastery.count({ where: { userId, mastery: { gt: 75 } } }),
  ]);
  const best = Math.max(0, ...attempts.map((a) => a.score ?? 0));
  return [
    { id: "first", emoji: "🎯", name: "First steps", desc: "Finish your first exam or lesson", earned: attempts.length > 0 },
    { id: "streak3", emoji: "🔥", name: "On fire", desc: "3-day study streak", earned: stats.bestStreak >= 3 },
    { id: "streak7", emoji: "⚡", name: "Unstoppable", desc: "7-day study streak", earned: stats.bestStreak >= 7 },
    { id: "score80", emoji: "🧠", name: "Sharp mind", desc: "Score 80% or more", earned: best >= 80 },
    { id: "perfect", emoji: "💯", name: "Perfectionist", desc: "Score 100% on anything", earned: best >= 100 },
    { id: "master", emoji: "👑", name: "Topic master", desc: "Master a topic (75%+)", earned: mastered > 0 },
    { id: "lessons10", emoji: "📚", name: "Bookworm", desc: "Complete 10 lessons", earned: attempts.filter((a) => a.kind === "lesson").length >= 10 },
    { id: "xp500", emoji: "💎", name: "XP collector", desc: "Earn 500 XP", earned: stats.totalXp >= 500 },
  ];
}
