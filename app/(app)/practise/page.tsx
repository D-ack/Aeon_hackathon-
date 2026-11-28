import Link from "next/link";
import { ArrowRightIcon, CameraIcon, HistoryIcon, PlayIcon, PlusIcon, ScrollTextIcon, SparklesIcon, TrophyIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cn, MODE_LABEL } from "@/lib/utils";
import { startAttempt } from "@/app/actions/practise";
import { Illustration, PageHeader, SubmitButton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Practise" };

type SetRow = Awaited<ReturnType<typeof loadSets>>[number];

function loadSets(userId: string) {
  return db.questionSet.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      course: { select: { code: true } },
      _count: { select: { questions: true } },
      attempts: { where: { submittedAt: { not: null } }, orderBy: { submittedAt: "desc" }, take: 1, select: { score: true } },
    },
  });
}

function scoreTone(s: number) {
  return s >= 75 ? "bg-emerald-100 text-emerald-700" : s >= 50 ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-700";
}

function SetCard({ s }: { s: SetRow }) {
  const last = s.attempts[0]?.score;
  return (
    <Card className="rounded-3xl transition-all hover:-translate-y-0.5 hover:shadow-lg">
      <CardContent className="flex h-full flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/practise/sets/${s.id}`} className="min-w-0">
            <p className="line-clamp-2 font-bold leading-snug hover:text-primary">{s.title}</p>
            <p className="text-xs text-muted-foreground">
              {s.course?.code ?? "No course"} · {s._count.questions} questions · {s.timeLimit} min
            </p>
          </Link>
          {last != null && <Badge className={cn("shrink-0", scoreTone(last))}>{Math.round(last)}%</Badge>}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="secondary">{MODE_LABEL[s.mode] ?? s.mode}</Badge>
          <Badge variant="outline" className="capitalize">{s.difficulty}</Badge>
          {s.source === "snap" && <Badge variant="outline">📸 Snap</Badge>}
        </div>
        <div className="mt-auto grid grid-cols-2 gap-2">
          <Button asChild variant="secondary"><Link href={`/practise/sets/${s.id}`}>Review</Link></Button>
          <form action={startAttempt}>
            <input type="hidden" name="setId" value={s.id} />
            <SubmitButton className="w-full" pendingText="…"><PlayIcon /> {last != null ? "Retake" : "Start"}</SubmitButton>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function PractisePage() {
  const user = await requireUser();
  const [sets, attempts] = await Promise.all([
    loadSets(user.id),
    db.attempt.findMany({
      where: { userId: user.id, submittedAt: { not: null } },
      orderBy: { submittedAt: "desc" },
      take: 6,
      include: { set: { select: { title: true } } },
    }),
  ]);
  const mine = sets.filter((s) => s.source !== "past");
  const past = sets.filter((s) => s.source === "past");
  const allScores = await db.attempt.aggregate({
    where: { userId: user.id, submittedAt: { not: null } },
    _avg: { score: true },
    _max: { score: true },
    _count: true,
  });

  return (
    <>
    <div className="stagger space-y-6">
      <PageHeader
        title="Practise"
        description="Exam-style questions from your own notes, marked instantly."
        action={<Button asChild className="hidden md:inline-flex"><Link href="/practise/new"><PlusIcon /> New quiz</Link></Button>}
      />

      <section className="grid gap-3 sm:grid-cols-3">
        <Link href="/practise/new" className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 p-5 text-white shadow-xl shadow-teal-900/15 transition-transform active:scale-[0.99] sm:col-span-1">
          <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-white/10 blur-xl" />
          <SparklesIcon className="size-7 text-amber-300" />
          <p className="mt-3 text-lg font-extrabold">Build a quiz</p>
          <p className="text-sm text-white/80">MCQ or written answers from your notes</p>
          <ArrowRightIcon className="mt-3 size-5 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link href="/practise/snap" className="group rounded-3xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
          <span className="grid size-11 place-items-center rounded-2xl bg-amber-100 text-amber-700"><CameraIcon className="size-5" /></span>
          <p className="mt-3 text-lg font-extrabold">Snap & Quiz</p>
          <p className="text-sm text-muted-foreground">Photo of the board → 5 questions</p>
        </Link>
        <a href="#past" className="group rounded-3xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><ScrollTextIcon className="size-5" /></span>
          <p className="mt-3 text-lg font-extrabold">Past questions</p>
          <p className="text-sm text-muted-foreground">{past.length} sets from previous exams</p>
        </a>
      </section>

      <section className="grid grid-cols-3 gap-3">
        {[
          { label: "Attempts", value: String(allScores._count), icon: HistoryIcon },
          { label: "Average", value: allScores._avg.score != null ? `${Math.round(allScores._avg.score)}%` : "—", icon: SparklesIcon },
          { label: "Best", value: allScores._max.score != null ? `${Math.round(allScores._max.score)}%` : "—", icon: TrophyIcon },
        ].map(({ label, value, icon: Icon }) => (
          <Card key={label} className="rounded-3xl">
            <CardContent className="flex flex-col items-center gap-1 text-center sm:flex-row sm:gap-3 sm:text-left">
              <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
              <div>
                <p className="text-2xl font-extrabold tabular-nums">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="space-y-3 lg:col-span-2">
          <h2 className="text-lg font-bold">My question sets</h2>
          {mine.length === 0 ? (
            <Card className="rounded-3xl">
              <CardContent className="flex flex-col items-center gap-2 py-6 text-center">
                <Illustration name="practise" className="w-52" />
                <p className="font-bold">No quizzes yet</p>
                <p className="text-sm text-muted-foreground">Build your first quiz from your notes in seconds.</p>
                <Button asChild className="mt-1"><Link href="/practise/new"><SparklesIcon /> Build a quiz</Link></Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">{mine.map((s) => <SetCard key={s.id} s={s} />)}</div>
          )}
        </section>

        <Card className="h-fit rounded-3xl">
          <CardHeader><CardTitle className="font-bold">Recent results</CardTitle></CardHeader>
          <CardContent className="space-y-1 px-2">
            {attempts.length === 0 && <p className="px-2 text-sm text-muted-foreground">Your exam results will show here.</p>}
            {attempts.map((a) => (
              <Link key={a.id} href={`/practise/attempts/${a.id}/results`} className="flex min-h-14 items-center gap-3 rounded-2xl px-2 hover:bg-muted">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{a.set.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.correct}/{a.total} correct · {a.submittedAt!.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </p>
                </div>
                <Badge className={scoreTone(a.score ?? 0)}>{Math.round(a.score ?? 0)}%</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <section id="past" className="scroll-mt-24 space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold"><ScrollTextIcon className="size-5 text-primary" /> Past questions</h2>
        {past.length === 0 ? (
          <p className="text-sm text-muted-foreground">No past questions for your courses yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{past.map((s) => <SetCard key={s.id} s={s} />)}</div>
        )}
      </section>

    </div>
    <Button asChild size="lg" className="fixed right-4 bottom-24 z-30 rounded-full shadow-xl shadow-primary/30 md:hidden">
      <Link href="/practise/new"><PlusIcon /> New quiz</Link>
    </Button>
    </>
  );
}
