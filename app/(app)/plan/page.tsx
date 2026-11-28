import Link from "next/link";
import { CalendarDaysIcon, ClockIcon, FlameIcon, PlayCircleIcon, RefreshCwIcon, TrophyIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildPlan } from "@/lib/plan";
import { fmtDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { setStudyHours } from "@/app/actions/plan";
import { startCourseTest, startLesson } from "@/app/actions/learn";
import { PageHeader, SubmitButton } from "@/components/common";
import { LaunchForm } from "@/components/learn/path";
import { ReminderManager, ReminderNotifier, TypeBadge } from "@/components/plan/reminders";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export const metadata = { title: "Study plan" };

const TINTS = ["border-l-stone-500", "border-l-amber-400", "border-l-sky-500", "border-l-emerald-500", "border-l-rose-400"];

export default async function PlanPage() {
  const user = await requireUser();
  const [{ plan, readiness, studyHours }, reminders, courses] = await Promise.all([
    buildPlan(user.id, 7),
    db.reminder.findMany({ where: { userId: user.id }, orderBy: { dueAt: "asc" } }),
    db.course.findMany({ where: { userId: user.id }, orderBy: { code: "asc" }, select: { id: true, code: true, examDate: true, examVenue: true, title: true } }),
  ]);
  const tint = (courseId: string) => TINTS[Math.max(0, courses.findIndex((c) => c.id === courseId)) % TINTS.length];
  const today = plan[0];

  // academic calendar: exams + reminders + plan, grouped by date, next 30 days
  type Ev = { when: Date; title: string; type: string; course?: string };
  const events: Ev[] = [
    ...courses.filter((c) => c.examDate).map((c) => ({ when: c.examDate!, title: `${c.code} exam${c.examVenue ? ` · ${c.examVenue}` : ""}`, type: "exam", course: c.code })),
    ...reminders.filter((r) => !r.done).map((r) => ({ when: r.dueAt, title: r.title, type: r.type, course: courses.find((c) => c.id === r.courseId)?.code })),
  ].filter((e) => e.when.getTime() > Date.now() - 864e5 && e.when.getTime() < Date.now() + 45 * 864e5);
  const byCourse = new Map<string, Ev[]>();
  for (const e of events.sort((a, b) => a.when.getTime() - b.when.getTime())) byCourse.set(e.course ?? "General", [...(byCourse.get(e.course ?? "General") ?? []), e]);

  return (
    <div className="stagger space-y-6">
      <PageHeader
        title="Study plan"
        description="Built from your exam dates, topics and weak spots. It re-plans itself after every exam."
        action={<ReminderNotifier reminders={reminders.filter((r) => !r.done).map((r) => ({ id: r.id, title: r.title, dueAt: r.dueAt.toISOString() }))} />}
      />

      {/* exam countdown + readiness */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {readiness.filter((r) => r.daysLeft != null && r.daysLeft >= 0).sort((a, b) => a.daysLeft! - b.daysLeft!).map((r) => (
          <Card key={r.id} className={cn("rounded-2xl", r.revision && "border-orange-200 bg-orange-50/40")}>
            <CardContent className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{r.code}</p>
                  <p className="text-xs text-muted-foreground">{r.daysLeft === 0 ? "Exam today!" : `${r.daysLeft} days to exam`}</p>
                </div>
                {r.revision ? <Badge className="bg-orange-100 text-orange-700"><FlameIcon /> Revision mode</Badge> : <Badge variant="secondary">Learning</Badge>}
              </div>
              <div>
                <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">Readiness</span><span className="font-semibold tabular-nums">{r.readiness}%</span></div>
                <Progress value={r.readiness} className="h-2.5" />
              </div>
              <LaunchForm action={startCourseTest} fields={{ courseId: r.id }} overlay="Preparing your course test…" buttonClass="h-10 text-xs" pendingText="Loading">
                <TrophyIcon /> Practice test
              </LaunchForm>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* today */}
        <Card className="rounded-2xl lg:col-span-1">
          <CardHeader>
            <CardTitle className="font-bold">Today</CardTitle>
            <CardDescription>{today.minutes} min planned</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {today.tasks.length === 0 && <p className="text-sm text-muted-foreground">Nothing planned. Add exam dates to your courses.</p>}
            {today.tasks.map((t, i) => (
              <div key={i} className={cn("flex items-center gap-3 rounded-2xl border border-l-4 p-3", tint(t.courseId))}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{t.label}</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground"><ClockIcon className="size-3" /> {t.minutes} min · {t.courseCode}</p>
                </div>
                {t.kind === "lesson" && t.topic && (
                  <LaunchForm action={startLesson} fields={{ courseId: t.courseId, topic: t.topic }} overlay="Getting your lesson ready…" className="w-20" buttonClass="h-9 text-xs" pendingText="…">Go</LaunchForm>
                )}
                {t.kind === "video" && <Button asChild size="sm" variant="secondary" className="h-9"><Link href="/weak-topics"><PlayCircleIcon /> Watch</Link></Button>}
                {t.kind === "test" && (
                  <LaunchForm action={startCourseTest} fields={{ courseId: t.courseId }} overlay="Preparing your course test…" className="w-20" buttonClass="h-9 text-xs" pendingText="…">Go</LaunchForm>
                )}
              </div>
            ))}
            <form action={setStudyHours} className="flex items-end gap-2 pt-2">
              <div className="flex-1 space-y-1">
                <label htmlFor="hours" className="text-xs font-semibold text-muted-foreground">Daily study budget (hours)</label>
                <select id="hours" name="hours" defaultValue={String(studyHours)} className="h-10 w-full rounded-xl border bg-card px-3 text-sm">
                  {[0.5, 1, 1.5, 2, 3, 4, 5].map((h) => <option key={h} value={h}>{h} h / day</option>)}
                </select>
              </div>
              <SubmitButton variant="secondary" pendingText="…"><RefreshCwIcon /> Re-plan</SubmitButton>
            </form>
          </CardContent>
        </Card>

        {/* weekly view */}
        <Card className="rounded-2xl lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-bold"><CalendarDaysIcon className="size-5 text-primary" /> This week</CardTitle>
            <CardAction><Badge variant="outline">{studyHours} h/day</Badge></CardAction>
          </CardHeader>
          <CardContent className="-mx-2 overflow-x-auto px-2">
            <div className="grid min-w-[640px] grid-cols-7 gap-2">
              {plan.map((d, di) => (
                <div key={di} className={cn("space-y-2 rounded-2xl p-2", di === 0 ? "bg-primary/10" : "bg-muted/40")}>
                  <p className={cn("text-xs font-semibold", di === 0 && "text-primary")}>{d.label}</p>
                  <p className="text-[10px] text-muted-foreground">{d.minutes} min</p>
                  {d.tasks.map((t, i) => (
                    <div key={i} className={cn("rounded-lg border border-l-4 bg-card p-1.5 text-[11px] leading-tight", tint(t.courseId))} title={`${t.label} · ${t.minutes} min`}>
                      <p className="line-clamp-2 font-semibold">{t.kind === "test" ? "🏆 " : t.kind === "video" ? "▶ " : ""}{t.topic ?? t.label}</p>
                      <p className="text-muted-foreground">{t.courseCode} · {t.minutes}m</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="font-bold">Reminders</CardTitle>
          <CardDescription>Study sessions, exams, assignments and readings. Repeating reminders roll forward when completed.</CardDescription>
        </CardHeader>
        <CardContent>
          <ReminderManager
            courses={courses.map((c) => ({ id: c.id, code: c.code }))}
            reminders={reminders.map((r) => ({ id: r.id, title: r.title, type: r.type, dueAt: r.dueAt.toISOString(), recurring: r.recurring, done: r.done, courseId: r.courseId }))}
          />
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="font-bold">Academic calendar</CardTitle>
          <CardDescription>Exams, deadlines and reminders by course (next 45 days)</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[...byCourse.entries()].map(([course, evs]) => (
            <div key={course} className="space-y-2">
              <p className="text-sm font-semibold">{course}</p>
              {evs.map((e, i) => (
                <div key={i} className="flex items-center gap-3 rounded-2xl border p-2.5">
                  <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-center leading-none">
                    <span className="text-[10px] font-semibold uppercase text-muted-foreground">{e.when.toLocaleDateString("en-GB", { month: "short" })}</span>
                    <span className="text-base font-semibold">{e.when.getDate()}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{e.title}</p>
                    <p className="text-xs text-muted-foreground">{fmtDate(e.when)}</p>
                  </div>
                  <TypeBadge type={e.type} />
                </div>
              ))}
            </div>
          ))}
          {events.length === 0 && <p className="text-sm text-muted-foreground">No upcoming events.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
