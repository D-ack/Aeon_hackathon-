import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeftIcon, BookOpenIcon, CalendarClockIcon, CameraIcon, FileTextIcon, GraduationCapIcon, PlayIcon, ScrollTextIcon,
  SparklesIcon, Trash2Icon, TrophyIcon, WifiOffIcon,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiEnabled } from "@/lib/ai";
import { deleteDocument } from "@/app/actions/courses";
import { startAttempt } from "@/app/actions/practise";
import { startCourseTest, startLesson } from "@/app/actions/learn";
import {
  CalendarUploadForm, DeleteCourseButton, EditCourseForm, ExamDateForm, RegenerateTopicsButton, UploadDocsForm,
} from "@/components/course-forms";
import { TopicList } from "@/components/topic-list";
import { Illustration, SubmitButton } from "@/components/common";
import { LaunchForm, LearningPath } from "@/components/learn/path";
import { countdownTone, daysUntil, fmtDate, toDateInput, toTimeInput } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const STATUS: Record<string, { label: string; cls: string }> = {
  extracted: { label: "Text extracted", cls: "bg-emerald-100 text-emerald-700" },
  processing: { label: "Processing…", cls: "bg-amber-100 text-amber-800" },
  empty: { label: "No text found", cls: "bg-orange-100 text-orange-700" },
  failed: { label: "Failed", cls: "bg-rose-100 text-rose-700" },
};

function Ring({ value }: { value: number }) {
  const r = 30, c = 2 * Math.PI * r;
  return (
    <div className="relative size-20 shrink-0">
      <svg viewBox="0 0 72 72" className="size-full -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-white/20" />
        <circle cx="36" cy="36" r={r} fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} className="text-amber-300" />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-lg font-black tabular-nums">{value}%</span>
    </div>
  );
}

export default async function CoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab } = await searchParams;
  const user = await requireUser();
  const course = await db.course.findFirst({
    where: { id, userId: user.id },
    include: { documents: { orderBy: { createdAt: "desc" } }, topics: { orderBy: { order: "asc" } } },
  });
  if (!course) notFound();

  const [mastery, lessonAttempts, sets, tests] = await Promise.all([
    db.topicMastery.findMany({ where: { userId: user.id, courseKey: course.id } }),
    db.attempt.findMany({
      where: { userId: user.id, kind: "lesson", submittedAt: { not: null }, set: { courseId: course.id, source: "lesson" } },
      select: { set: { select: { scope: true } } },
    }),
    db.questionSet.findMany({
      where: { userId: user.id, courseId: course.id, source: { in: ["past", "ai"] } },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { questions: true } }, attempts: { where: { submittedAt: { not: null } }, orderBy: { score: "desc" }, take: 1, select: { score: true } } },
    }),
    db.attempt.findMany({
      where: { userId: user.id, kind: "test", submittedAt: { not: null }, set: { courseId: course.id } },
      orderBy: { submittedAt: "desc" },
      select: { id: true, score: true, submittedAt: true },
    }),
  ]);

  const mOf = new Map(mastery.map((m) => [m.topic, m.mastery]));
  const nodes = course.topics.map((t) => ({
    title: t.title,
    week: t.week,
    mastery: mOf.get(t.title) ?? null,
    lessons: lessonAttempts.filter((a) => a.set.scope === t.title).length,
  }));
  const firstNew = nodes.findIndex((n) => n.mastery == null);
  const weakest = nodes.reduce((best, n, i) => (n.mastery != null && (best < 0 || n.mastery < (nodes[best].mastery ?? 101)) ? i : best), -1);
  const nextIdx = firstNew >= 0 ? firstNew : Math.max(0, weakest);
  const progress = nodes.length ? Math.round(nodes.reduce((s, n) => s + (n.mastery ?? 0), 0) / nodes.length) : 0;
  const mastered = nodes.filter((n) => (n.mastery ?? 0) > 75).length;
  const bestTest = tests.length ? Math.max(...tests.map((t) => t.score ?? 0)) : null;
  const days = course.examDate ? daysUntil(course.examDate) : null;
  const hasScheme = course.documents.some((d) => d.kind === "scheme" && d.status === "extracted");
  const past = sets.filter((s) => s.source === "past");
  const mine = sets.filter((s) => s.source === "ai");
  const next = nodes[nextIdx];

  return (
    <div className="stagger space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link href="/courses"><ArrowLeftIcon /> Courses</Link>
      </Button>

      {/* Course hero (Coursera-style header with progress) */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 p-5 text-white shadow-xl shadow-teal-900/15 md:p-7">
        <div className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-white/10 blur-xl" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
          <Ring value={progress} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white/70">{course.code}</p>
            <h1 className="text-2xl font-black leading-tight md:text-3xl">{course.title}</h1>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge className="bg-white/15 text-white"><BookOpenIcon /> {nodes.length} topics</Badge>
              <Badge className="bg-white/15 text-white">👑 {mastered} mastered</Badge>
              {bestTest != null && <Badge className="bg-white/15 text-white"><TrophyIcon /> Best test {Math.round(bestTest)}%</Badge>}
              {days !== null && days >= 0 && (
                <Badge className={cn(countdownTone(days))}><CalendarClockIcon /> Exam in {days}d · {fmtDate(course.examDate!)}</Badge>
              )}
            </div>
          </div>
          {next && (
            <LaunchForm
              action={startLesson}
              fields={{ courseId: course.id, topic: next.title }}
              overlay="Getting your lesson ready…"
              className="md:w-64"
              buttonClass="border-amber-600 bg-amber-400 text-amber-950 hover:bg-amber-300"
            >
              <PlayIcon className="fill-current" /> {firstNew >= 0 && nodes.some((n) => n.mastery != null) ? "Continue" : firstNew >= 0 ? "Start learning" : "Practise weakest"}
            </LaunchForm>
          )}
        </div>
        {next && <p className="relative mt-3 text-sm text-white/80">Up next: <b>{next.title}</b></p>}
      </section>

      {!aiEnabled() && (
        <p className="flex items-center gap-2 rounded-2xl bg-muted px-3 py-2 text-xs text-muted-foreground">
          <WifiOffIcon className="size-4" /> Offline AI mode. Add GEMINI_API_KEY for AI lessons and tests.
        </p>
      )}

      <Tabs defaultValue={tab === "tests" || tab === "materials" ? tab : nodes.length ? "learn" : "materials"} className="gap-5">
        <TabsList className="grid h-12 w-full grid-cols-3 rounded-2xl p-1 md:w-[28rem]">
          <TabsTrigger value="learn" className="rounded-xl font-bold"><GraduationCapIcon /> Learn</TabsTrigger>
          <TabsTrigger value="tests" className="rounded-xl font-bold"><TrophyIcon /> Tests</TabsTrigger>
          <TabsTrigger value="materials" className="rounded-xl font-bold"><FileTextIcon /> Materials</TabsTrigger>
        </TabsList>

        {/* LEARN: Duolingo-style path */}
        <TabsContent value="learn" className="animate-rise">
          {nodes.length === 0 ? (
            <Card className="rounded-3xl">
              <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
                <Illustration name="upload" className="w-52" />
                <p className="text-lg font-bold">Upload notes to build your learning path</p>
                <p className="text-sm text-muted-foreground">AEON turns your notes into topics, lessons and tests.</p>
                <Button asChild className="mt-2"><Link href={`/courses/${course.id}?tab=materials`}>Upload notes</Link></Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
              <Card className="rounded-3xl bg-gradient-to-b from-teal-50/70 to-card">
                <CardContent>
                  <LearningPath courseId={course.id} courseCode={course.code} nodes={nodes} nextIdx={nextIdx} />
                </CardContent>
              </Card>
              <div className="space-y-4">
                <Card className="rounded-3xl">
                  <CardHeader><CardTitle className="font-bold">Your progress</CardTitle></CardHeader>
                  <CardContent className="space-y-2.5">
                    {nodes.map((n) => (
                      <div key={n.title} className="flex items-center gap-2 text-sm">
                        <span className={cn("size-2.5 shrink-0 rounded-full", n.mastery == null ? "bg-slate-300" : n.mastery > 75 ? "bg-amber-400" : n.mastery >= 50 ? "bg-teal-500" : "bg-rose-400")} />
                        <span className="min-w-0 flex-1 truncate">{n.title}</span>
                        <span className="font-bold tabular-nums text-muted-foreground">{n.mastery == null ? "—" : `${Math.round(n.mastery)}%`}</span>
                      </div>
                    ))}
                    <p className="pt-1 text-xs text-muted-foreground">👑 mastered &gt;75% · 🟢 learning · 🔴 needs work</p>
                  </CardContent>
                </Card>
                <Card className="rounded-3xl">
                  <CardContent className="space-y-2 text-center">
                    <Illustration name="tutor" className="mx-auto w-36" />
                    <p className="font-bold">Stuck on a topic?</p>
                    <Button asChild variant="secondary" className="w-full"><Link href="/tutor">Ask the AI tutor</Link></Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </TabsContent>

        {/* TESTS: Coursera-style graded assessments */}
        <TabsContent value="tests" className="animate-rise space-y-4">
          <Card className="overflow-hidden rounded-3xl border-amber-200">
            <CardContent className="grid items-center gap-4 md:grid-cols-[auto_1fr_auto]">
              <div className="grid size-16 place-items-center rounded-2xl border-b-[6px] border-amber-600 bg-amber-400 text-white"><TrophyIcon className="size-8 fill-current" /></div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-amber-700">Graded assessment</p>
                <p className="text-xl font-black">{course.code} course test</p>
                <p className="text-sm text-muted-foreground">10 questions across all topics · 12 minutes · Passing grade 70%</p>
                {bestTest != null && (
                  <p className="mt-1 text-sm font-semibold">
                    Best: {Math.round(bestTest)}% {bestTest >= 70 ? <span className="text-emerald-600">· Passed ✓</span> : <span className="text-rose-600">· Not passed yet</span>} · {tests.length} attempt{tests.length > 1 ? "s" : ""}
                  </p>
                )}
              </div>
              <LaunchForm action={startCourseTest} fields={{ courseId: course.id }} overlay="Preparing your course test…" className="md:w-52" buttonClass="border-amber-700 bg-amber-500 hover:bg-amber-500/90">
                {tests.length ? "Retake test" : "Start test"}
              </LaunchForm>
            </CardContent>
          </Card>

          {tests.length > 0 && (
            <Card className="rounded-3xl">
              <CardHeader><CardTitle className="font-bold">Test history</CardTitle></CardHeader>
              <CardContent className="space-y-1 px-2">
                {tests.map((t) => (
                  <Link key={t.id} href={`/practise/attempts/${t.id}/results`} className="flex min-h-12 items-center justify-between rounded-xl px-2 hover:bg-muted">
                    <span className="text-sm">{t.submittedAt!.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    <Badge className={cn((t.score ?? 0) >= 70 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700")}>{Math.round(t.score ?? 0)}%</Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-3xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-bold"><ScrollTextIcon className="size-5 text-primary" /> Past questions</CardTitle>
                <CardDescription>Real exam-style papers for {course.code}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {past.length === 0 && <p className="text-sm text-muted-foreground">No past questions yet.</p>}
                {past.map((s) => (
                  <div key={s.id} className="flex items-center gap-3 rounded-2xl border p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{s.title}</p>
                      <p className="text-xs text-muted-foreground">{s._count.questions} questions · {s.timeLimit} min{s.attempts[0] ? ` · best ${Math.round(s.attempts[0].score ?? 0)}%` : ""}</p>
                    </div>
                    <form action={startAttempt}>
                      <input type="hidden" name="setId" value={s.id} />
                      <SubmitButton size="sm" className="h-9" pendingText="…"><PlayIcon /> Start</SubmitButton>
                    </form>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="rounded-3xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-bold"><SparklesIcon className="size-5 text-primary" /> Custom quizzes</CardTitle>
                <CardDescription>Pick topic, difficulty, MCQ or written answers</CardDescription>
                <CardAction><Button asChild size="sm" className="h-9"><Link href={`/practise/new?course=${course.id}`}>New</Link></Button></CardAction>
              </CardHeader>
              <CardContent className="space-y-2">
                {mine.length === 0 && <p className="text-sm text-muted-foreground">Build a quiz with exactly the settings you want.</p>}
                {mine.slice(0, 5).map((s) => (
                  <Link key={s.id} href={`/practise/sets/${s.id}`} className="flex items-center gap-3 rounded-2xl border p-3 transition-colors hover:bg-muted">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{s.title}</p>
                      <p className="text-xs text-muted-foreground">{s._count.questions} questions{s.attempts[0] ? ` · best ${Math.round(s.attempts[0].score ?? 0)}%` : ""}</p>
                    </div>
                  </Link>
                ))}
                <Button asChild variant="ghost" className="w-full"><Link href="/practise/snap"><CameraIcon /> Snap &amp; Quiz from a photo</Link></Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* MATERIALS: uploads, topics, exam date, details */}
        <TabsContent value="materials" className="animate-rise">
          <div className="grid gap-4 lg:grid-cols-5">
            <div className="space-y-4 lg:col-span-3">
              <Card className="rounded-3xl">
                <CardHeader>
                  <CardTitle className="font-bold">Upload notes &amp; scheme of work</CardTitle>
                  <CardDescription>AEON reads the text and builds your topics and lessons.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <UploadDocsForm id={course.id} />
                  {course.documents.length > 0 && (
                    <>
                      <Separator />
                      <ul className="space-y-2">
                        {course.documents.map((d) => {
                          const s = STATUS[d.status] ?? STATUS.processing;
                          return (
                            <li key={d.id} className="flex items-center gap-3 rounded-2xl border p-2.5">
                              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><FileTextIcon className="size-5" /></span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold">{d.filename}</p>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <Badge className={s.cls}>{s.label}</Badge>
                                  <Badge variant="outline">{d.kind === "scheme" ? "Scheme" : "Notes"}</Badge>
                                  {d.status === "extracted" && <span className="text-xs text-muted-foreground">{d.charCount.toLocaleString()} chars</span>}
                                </div>
                                {d.error && <p className="mt-1 text-xs text-destructive">{d.error}</p>}
                              </div>
                              <form action={deleteDocument}>
                                <input type="hidden" name="docId" value={d.id} />
                                <Button variant="ghost" size="icon" aria-label="Delete file" className="text-destructive hover:text-destructive"><Trash2Icon /></Button>
                              </form>
                            </li>
                          );
                        })}
                      </ul>
                    </>
                  )}
                </CardContent>
              </Card>
              <Card className="rounded-3xl">
                <CardHeader>
                  <CardTitle className="font-bold">Topics ({course.topics.length})</CardTitle>
                  <CardDescription>These become your learning path. Tap to rename or change week.</CardDescription>
                  {hasScheme && <CardAction><Badge variant="secondary">Mapped to scheme</Badge></CardAction>}
                </CardHeader>
                <CardContent className="space-y-3">
                  <TopicList courseId={course.id} topics={course.topics} />
                  <RegenerateTopicsButton id={course.id} />
                </CardContent>
              </Card>
            </div>
            <div className="space-y-4 lg:col-span-2">
              <Card className="overflow-hidden rounded-3xl">
                <CardHeader>
                  <CardTitle className="font-bold">Exam date</CardTitle>
                  <CardDescription>Type it in, or upload a timetable or photo.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ExamDateForm id={course.id} date={toDateInput(course.examDate)} time={toTimeInput(course.examDate)} venue={course.examVenue ?? ""} />
                  <details className="rounded-2xl bg-muted/60 p-3">
                    <summary className="cursor-pointer list-none text-sm font-semibold text-primary">✨ Or let AI read your timetable</summary>
                    <div className="pt-3"><CalendarUploadForm /></div>
                  </details>
                </CardContent>
              </Card>
              <Card className="rounded-3xl">
                <CardHeader><CardTitle className="font-bold">Course details</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <EditCourseForm id={course.id} code={course.code} title={course.title} />
                  <DeleteCourseButton id={course.id} code={course.code} />
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
