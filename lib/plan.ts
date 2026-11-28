import "server-only";
import { db } from "./db";
import { daysUntil } from "./dates";

export type PlanTask = {
  kind: "lesson" | "test" | "video" | "review";
  courseId: string;
  courseCode: string;
  topic?: string;
  label: string;
  minutes: number;
};
export type PlanDay = { date: Date; label: string; tasks: PlanTask[]; minutes: number };
export type CourseReadiness = { id: string; code: string; title: string; daysLeft: number | null; readiness: number; revision: boolean };

/**
 * Day-by-day plan from exam dates, topics (scheme weeks), mastery and the daily hours budget.
 * Deterministic and instant, so it re-plans automatically every time a score comes in or a day is missed.
 * Exams within 14 days switch that course to revision mode: shorter 15-min cycles, weighted to weak topics.
 */
export async function buildPlan(userId: string, days = 7) {
  const [user, courses, mastery] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { studyHours: true } }),
    db.course.findMany({ where: { userId }, include: { topics: { orderBy: { order: "asc" } } } }),
    db.topicMastery.findMany({ where: { userId } }),
  ]);
  const budget = Math.round(user.studyHours * 60);

  const readiness: CourseReadiness[] = courses.map((c) => {
    const m = mastery.filter((x) => x.courseKey === c.id);
    const avg = c.topics.length ? m.reduce((s, x) => s + x.mastery, 0) / c.topics.length : 0;
    const left = c.examDate ? daysUntil(c.examDate) : null;
    // readiness: mastery, nudged down when the exam is close and coverage is incomplete
    const coverage = c.topics.length ? m.length / c.topics.length : 0;
    const urgencyPenalty = left != null && left <= 14 ? (1 - coverage) * 15 : 0;
    return { id: c.id, code: c.code, title: c.title, daysLeft: left, readiness: Math.max(0, Math.round(avg - urgencyPenalty)), revision: left != null && left >= 0 && left <= 14 };
  });

  // candidate items with a priority that decays as they get scheduled
  type Item = { courseId: string; code: string; topic: string; prio: number; revision: boolean };
  const items: Item[] = [];
  for (const c of courses) {
    const left = c.examDate ? daysUntil(c.examDate) : 60;
    if (left < 0) continue;
    const urgency = 1 / Math.max(1, left) + 0.02;
    const revision = left <= 14;
    for (const t of c.topics) {
      const m = mastery.find((x) => x.courseKey === c.id && x.topic === t.title)?.mastery;
      const need = m == null ? 0.9 : (100 - m) / 100;
      items.push({ courseId: c.id, code: c.code, topic: t.title, prio: urgency * (need + 0.1) * (revision ? 2 : 1), revision });
    }
  }

  const plan: PlanDay[] = [];
  for (let d = 0; d < days; d++) {
    const date = new Date();
    date.setDate(date.getDate() + d);
    const tasks: PlanTask[] = [];
    let used = 0;
    // every 3rd day, courses in revision mode get a full timed test
    for (const r of readiness.filter((x) => x.revision && x.daysLeft != null && x.daysLeft > d && d % 3 === 2)) {
      if (used + 15 > budget) break;
      tasks.push({ kind: "test", courseId: r.id, courseCode: r.code, label: `${r.code} course test (timed)`, minutes: 15 });
      used += 15;
    }
    while (used < budget) {
      const pick = items
        .filter((i) => {
          const c = courses.find((x) => x.id === i.courseId)!;
          return !c.examDate || daysUntil(c.examDate) > d; // nothing after that exam
        })
        .sort((a, b) => b.prio - a.prio)[0];
      if (!pick || pick.prio <= 0) break;
      const minutes = pick.revision ? 15 : 25;
      if (used + minutes > budget) break;
      const weak = (mastery.find((x) => x.courseKey === pick.courseId && x.topic === pick.topic)?.mastery ?? 100) < 50;
      tasks.push({
        kind: "lesson",
        courseId: pick.courseId,
        courseCode: pick.code,
        topic: pick.topic,
        label: `${pick.revision ? "Revise" : "Study"} ${pick.topic}`,
        minutes,
      });
      used += minutes;
      if (weak && used + 10 <= budget && d < 3) {
        tasks.push({ kind: "video", courseId: pick.courseId, courseCode: pick.code, topic: pick.topic, label: `Watch: ${pick.topic}`, minutes: 10 });
        used += 10;
      }
      pick.prio *= 0.35; // spread topics across the week
    }
    plan.push({
      date,
      label: d === 0 ? "Today" : d === 1 ? "Tomorrow" : date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
      tasks,
      minutes: used,
    });
  }
  return { plan, readiness, budget, studyHours: user.studyHours };
}
