import Link from "next/link";
import { ArrowRightIcon, BookOpenIcon, CalendarClockIcon, FileTextIcon, LayersIcon, PlusIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { countdownTone, daysUntil, fmtDate, fmtTime } from "@/lib/dates";
import { Illustration } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getStats } from "@/lib/gamify";
import { startDailyChallenge, startLesson } from "@/app/actions/learn";
import { LaunchForm } from "@/components/learn/path";
import { StreakCard, TaskList } from "@/components/home/daily";
import { ReminderNotifier } from "@/components/plan/reminders";

export const metadata = { title: "Home" };

const COURSE_TINTS = ["from-teal-500 to-cyan-600", "from-amber-400 to-orange-500", "from-emerald-500 to-teal-600", "from-sky-500 to-cyan-600"];

export default async function HomePage() {
  const user = await requireUser();
  const courses = await db.course.findMany({
    where: { userId: user.id },
    include: { _count: { select: { topics: true, documents: true } } },
    orderBy: { code: "asc" },
  });
  const upcoming = courses
    .filter((c) => c.examDate && daysUntil(c.examDate) >= 0)
    .sort((a, b) => a.examDate!.getTime() - b.examDate!.getTime());
  const next = upcoming[0];
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const topics = courses.reduce((s, c) => s + c._count.topics, 0);
  const files = courses.reduce((s, c) => s + c._count.documents, 0);

  // --- daily hook ---
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [stats, mastery, challengeToday, videoToday, focusCourse] = await Promise.all([
    getStats(user.id),
    db.topicMastery.findMany({ where: { userId: user.id }, orderBy: { mastery: "asc" } }),
    db.attempt.count({ where: { userId: user.id, kind: "challenge", submittedAt: { gte: startOfDay } } }),
    db.videoProgress.count({ where: { userId: user.id, createdAt: { gte: startOfDay } } }),
    (next ?? courses[0])
      ? db.course.findUnique({ where: { id: (next ?? courses[0]).id }, include: { topics: { orderBy: { order: "asc" } } } })
      : null,
  ]);
  const readiness = (courseId: string) => {
    const m = mastery.filter((x) => x.courseKey === courseId);
    const c = courses.find((x) => x.id === courseId);
    return c && c._count.topics ? Math.round(m.reduce((s, x) => s + x.mastery, 0) / c._count.topics) : 0;
  };
  const focusM = new Map(mastery.filter((m) => m.courseKey === focusCourse?.id).map((m) => [m.topic, m.mastery]));
  const focusTopic =
    focusCourse?.topics.find((t) => !focusM.has(t.title))?.title ??
    [...(focusCourse?.topics ?? [])].sort((a, b) => (focusM.get(a.title) ?? 0) - (focusM.get(b.title) ?? 0))[0]?.title;
  const weakest = mastery.find((m) => m.courseKey !== "none");
  const tasks = [
    {
      label: focusTopic ? `Study: ${focusTopic}` : "Study a topic",
      sub: focusCourse ? `${focusCourse.code} lesson · 5 questions · +50 XP` : "Add a course to get lessons",
      done: stats.todayLessons > 0,
      action: focusCourse && focusTopic ? (
        <LaunchForm action={startLesson} fields={{ courseId: focusCourse.id, topic: focusTopic }} overlay="Getting your lesson ready…" className="w-24" buttonClass="h-9 text-xs">Start</LaunchForm>
      ) : undefined,
    },
    {
      label: "Daily challenge",
      sub: "5 quick questions on your weak spots · +65 XP",
      done: challengeToday > 0,
      action: <LaunchForm action={startDailyChallenge} fields={{}} overlay="Building today's challenge…" className="w-24" buttonClass="h-9 text-xs">Play</LaunchForm>,
    },
    {
      label: weakest ? `Watch a video: ${weakest.topic}` : "Watch a topic video",
      sub: "Recommended for your weakest topic",
      done: videoToday > 0,
      href: "/weak-topics",
    },
    { label: `Hit your ${stats.dailyGoal} XP goal`, sub: `${stats.todayXp}/${stats.dailyGoal} XP so far`, done: stats.todayXp >= stats.dailyGoal },
  ];
  const doneCount = tasks.filter((t) => t.done).length;
  const reminders = await db.reminder.findMany({ where: { userId: user.id, done: false }, orderBy: { dueAt: "asc" }, take: 3 });

  return (
    <div className="stagger space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            {greet} · {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{user.name.split(" ")[0]}, let&apos;s get ahead today 👋</h1>
        </div>
        <Button asChild variant="secondary" className="hidden md:inline-flex">
          <Link href="/courses"><PlusIcon /> Add course</Link>
        </Button>
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <StreakCard {...stats} />
          <div className="relative overflow-hidden rounded-3xl border-2 border-b-4 border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50 p-5">
            <div className="flex items-center gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl border-b-4 border-amber-600 bg-amber-400 text-3xl">⚡</span>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-black">Daily challenge</p>
                <p className="text-sm text-amber-900/80">{challengeToday ? "Done for today! Come back tomorrow 🎉" : "5 quick questions on your weak spots. Keep the streak alive!"}</p>
              </div>
              {!challengeToday && (
                <LaunchForm action={startDailyChallenge} fields={{}} overlay="Building today's challenge…" className="w-28" buttonClass="border-amber-700 bg-amber-500 hover:bg-amber-500/90">Play</LaunchForm>
              )}
            </div>
          </div>
        </div>
        <Card className="rounded-3xl lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Today&apos;s tasks</CardTitle>
            <CardAction><Badge variant="secondary" className="tabular-nums">{doneCount}/{tasks.length}</Badge></CardAction>
          </CardHeader>
          <CardContent>
            <TaskList tasks={tasks} />
            <div className="mt-4 space-y-2 border-t pt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">Upcoming reminders</p>
                <Link href="/plan" className="text-xs font-bold text-primary">Plan &amp; calendar →</Link>
              </div>
              {reminders.length === 0 && <p className="text-xs text-muted-foreground">No reminders. Add one in your study plan.</p>}
              {reminders.map((r) => (
                <div key={r.id} className="flex items-center gap-2 text-sm">
                  <span>{r.type === "exam" ? "📝" : r.type === "assignment" ? "📌" : r.type === "reading" ? "📚" : "📖"}</span>
                  <span className="min-w-0 flex-1 truncate">{r.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{r.dueAt.toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span>
                </div>
              ))}
              <ReminderNotifier reminders={reminders.map((r) => ({ id: r.id, title: r.title, dueAt: r.dueAt.toISOString() }))} />
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        {/* Next exam hero */}
        {next ? (
          <Link
            href={`/courses/${next.id}`}
            className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 p-6 text-white shadow-xl shadow-teal-900/15 transition-transform active:scale-[0.99] lg:col-span-2"
          >
            <div className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-white/10 blur-xl" />
            <div className="relative grid items-center gap-4 md:grid-cols-[1fr_auto]">
              <div>
                <Badge className="bg-white/15 text-white backdrop-blur">Next exam</Badge>
                <p className="mt-3 text-2xl font-extrabold md:text-3xl">{next.code}</p>
                <p className="text-white/80">{next.title}</p>
                <div className="mt-5 flex items-end gap-6">
                  <div>
                    <p className="text-6xl font-black leading-none text-amber-300 tabular-nums">{daysUntil(next.examDate!)}</p>
                    <p className="mt-1 text-sm text-white/80">days to go</p>
                  </div>
                  <div className="text-sm text-white/85">
                    <p className="flex items-center gap-1.5"><CalendarClockIcon className="size-4" /> {fmtDate(next.examDate!)}</p>
                    <p className="mt-0.5 pl-5.5">{fmtTime(next.examDate!)}{next.examVenue ? ` · ${next.examVenue}` : ""}</p>
                  </div>
                </div>
              </div>
              <div className="heavy hidden rounded-3xl bg-white/95 p-2 shadow-lg md:block">
                <Illustration name="hero-study" className="w-64 !block" priority />
              </div>
            </div>
          </Link>
        ) : (
          <Link href="/courses" className="lg:col-span-2">
            <Card className="h-full rounded-3xl border-2 border-dashed border-primary/30 bg-primary/5 shadow-none">
              <CardContent className="flex flex-col items-center gap-2 py-6 text-center md:flex-row md:text-left">
                <Illustration name="calendar" className="w-44" />
                <div>
                  <p className="text-lg font-bold">Add your exam dates</p>
                  <p className="text-sm text-muted-foreground">AEON counts down and plans your revision around them.</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
          <Stat icon={BookOpenIcon} label="Courses" value={courses.length} />
          <Stat icon={LayersIcon} label="Topics" value={topics} />
          <Stat icon={FileTextIcon} label="Files" value={files} />
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle className="text-lg font-bold">Upcoming exams</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 px-2">
            {upcoming.length === 0 && <p className="px-2 text-sm text-muted-foreground">No exam dates yet.</p>}
            {upcoming.map((c) => {
              const d = daysUntil(c.examDate!);
              return (
                <Link key={c.id} href={`/courses/${c.id}`} className="flex min-h-14 items-center gap-3 rounded-2xl px-2 transition-colors hover:bg-muted">
                  <div className="grid size-11 place-items-center rounded-xl bg-muted text-center leading-none">
                    <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                      {c.examDate!.toLocaleDateString("en-GB", { month: "short" })}
                    </span>
                    <span className="text-base font-extrabold">{c.examDate!.getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{c.code}</p>
                    <p className="truncate text-xs text-muted-foreground">Ready {readiness(c.id)}%{d <= 14 ? " · 🔥 Revision mode" : ""}</p>
                  </div>
                  <Badge className={cn("tabular-nums", countdownTone(d))}>{d === 0 ? "Today" : `${d}d`}</Badge>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card className="rounded-3xl lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg font-bold">My courses</CardTitle>
            <CardAction>
              <Button asChild variant="ghost" size="sm">
                <Link href="/courses">Manage <ArrowRightIcon /></Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            {courses.length === 0 ? (
              <div className="flex flex-col items-center py-4 text-center">
                <Illustration name="empty-books" className="w-48" />
                <p className="font-semibold">No courses yet</p>
                <Button asChild className="mt-3"><Link href="/courses"><PlusIcon /> Add your first course</Link></Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {courses.map((c, i) => (
                  <Link
                    key={c.id}
                    href={`/courses/${c.id}`}
                    className="group flex items-center gap-3 rounded-2xl border p-3 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
                  >
                    <div className={cn("grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-xs font-black text-white shadow-md", COURSE_TINTS[i % COURSE_TINTS.length])}>
                      {c.code.replace(/\s+/g, "").slice(0, 3)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{c.code}</p>
                      <p className="truncate text-sm text-muted-foreground">{c.title}</p>
                      <p className="text-xs text-muted-foreground">{c._count.topics} topics · {c._count.documents} files</p>
                    </div>
                    <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof BookOpenIcon; label: string; value: number }) {
  return (
    <Card className="rounded-3xl">
      <CardContent className="flex flex-col items-center gap-1 text-center lg:flex-row lg:gap-4 lg:text-left">
        <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Icon className="size-5" />
        </span>
        <div>
          <p className="text-2xl font-extrabold tabular-nums">{value}</p>
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}
