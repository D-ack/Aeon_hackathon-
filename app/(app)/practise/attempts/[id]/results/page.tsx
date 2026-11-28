import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeftIcon, BookmarkIcon, CheckCircle2Icon, ClockIcon, MessageCircleIcon, RotateCcwIcon, TargetIcon, XCircleIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cn, parseList } from "@/lib/utils";
import { startAttempt } from "@/app/actions/practise";
import { SubmitButton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Rich } from "@/components/rich-text";
import { Progress } from "@/components/ui/progress";

export const metadata = { title: "Results" };

const LETTERS = ["A", "B", "C", "D"];

function verdict(score: number) {
  if (score >= 80) return { text: "Excellent work! 🎉", sub: "You've mastered this set." };
  if (score >= 60) return { text: "Good job! 👏", sub: "A little more practice and you're there." };
  if (score >= 40) return { text: "Getting there 💪", sub: "Review the explanations below, then retake." };
  return { text: "Keep going 📚", sub: "Study the weak topics below and try again." };
}

function ScoreRing({ score }: { score: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-36 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeWidth="10" className="text-white/15" />
        <circle
          cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)}
          className="text-amber-300 transition-[stroke-dashoffset] duration-1000"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-4xl font-semibold tabular-nums">{Math.round(score)}%</p>
          <p className="text-xs text-white/70">score</p>
        </div>
      </div>
    </div>
  );
}

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const attempt = await db.attempt.findFirst({
    where: { id, userId: user.id },
    include: {
      set: { include: { questions: { orderBy: { order: "asc" } } } },
      answers: true,
    },
  });
  if (!attempt) notFound();
  if (!attempt.submittedAt) redirect(`/practise/attempts/${attempt.id}`);

  const score = attempt.score ?? 0;
  const v = verdict(score);
  const mins = Math.max(1, Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 60000));
  const byQ = new Map(attempt.answers.map((a) => [a.questionId, a]));

  // per-topic breakdown
  const topics = new Map<string, { got: number; total: number }>();
  for (const q of attempt.set.questions) {
    const t = topics.get(q.topic) ?? { got: 0, total: 0 };
    t.total += 1;
    t.got += byQ.get(q.id)?.score ?? 0;
    topics.set(q.topic, t);
  }

  return (
    <div className="stagger space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={attempt.set.courseId ? `/courses/${attempt.set.courseId}` : "/home"}><ArrowLeftIcon /> {attempt.set.courseId ? "Back to course" : "Home"}</Link>
      </Button>

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-stone-600 via-stone-700 to-stone-800 p-6 text-white">
        <div className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-white/10 blur-xl" />
        <div className="relative flex flex-col items-center gap-5 text-center md:flex-row md:text-left">
          <ScoreRing score={score} />
          <div className="flex-1 space-y-2">
            <p className="text-sm text-white/70">{attempt.set.title}</p>
            <h1 className="text-2xl font-semibold md:text-3xl">{v.text}</h1>
            <p className="text-white/80">{v.sub}</p>
            <div className="flex flex-wrap justify-center gap-2 pt-1 md:justify-start">
              <Badge className="bg-white/15 text-white">{attempt.correct}/{attempt.total} correct</Badge>
              <Badge className="bg-white/15 text-white"><ClockIcon /> {mins} min</Badge>
              {attempt.autoSubmit && <Badge className="bg-amber-300 text-amber-950">Auto-submitted at time-up</Badge>}
            </div>
          </div>
          <div className="flex w-full flex-col gap-2 md:w-auto">
            <form action={startAttempt}>
              <input type="hidden" name="setId" value={attempt.setId} />
              <SubmitButton size="lg" className="w-full bg-white text-stone-800 hover:bg-white/90" pendingText="Starting…">
                <RotateCcwIcon /> Retake
              </SubmitButton>
            </form>
            <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/15 hover:text-white">
              <Link href={`/practise/sets/${attempt.setId}`}>Review set</Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-white hover:bg-white/15 hover:text-white">
              <Link href="/weak-topics"><TargetIcon /> Weak topics</Link>
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="rounded-2xl lg:order-2">
          <CardHeader>
            <CardTitle className="font-bold">By topic</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[...topics.entries()].map(([t, s]) => {
              const pct = Math.round((s.got / s.total) * 100);
              return (
                <div key={t} className="space-y-1.5">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-medium">{t}</span>
                    <span className={cn("font-bold tabular-nums", pct < 50 ? "text-rose-600" : pct > 75 ? "text-primary" : "text-amber-600")}>{pct}%</span>
                  </div>
                  <Progress value={pct} className="h-2" />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-3 lg:order-1 lg:col-span-2">
          <h2 className="text-lg font-bold">Question by question</h2>
          {attempt.set.questions.map((q, i) => {
            const a = byQ.get(q.id);
            const options = q.options ? parseList(q.options) : null;
            const ok = a?.correct ?? false;
            const partial = !options && a && a.score > 0 && a.score < 0.6;
            return (
              <Card key={q.id} className={cn("rounded-2xl border-l-4", ok ? "border-l-emerald-500" : partial ? "border-l-amber-400" : "border-l-rose-400")}>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {ok ? (
                      <Badge className="bg-emerald-100 text-emerald-700"><CheckCircle2Icon /> Correct</Badge>
                    ) : partial ? (
                      <Badge className="bg-amber-100 text-amber-800">Partly correct</Badge>
                    ) : (
                      <Badge className="bg-rose-100 text-rose-700"><XCircleIcon /> {a?.response ? "Incorrect" : "Not answered"}</Badge>
                    )}
                    {!options && a && <Badge variant="outline">{Math.round(a.score * 100)}%</Badge>}
                    <Badge variant="outline">{q.topic}</Badge>
                    {a?.flagged && <Badge className="bg-amber-100 text-amber-800"><BookmarkIcon /> Marked</Badge>}
                  </div>
                  <p className="font-semibold leading-relaxed"><span className="text-muted-foreground">{i + 1}.</span> <Rich>{q.text}</Rich></p>

                  {options ? (
                    <ul className="grid gap-1.5">
                      {options.map((opt, oi) => {
                        const isAnswer = String(oi) === q.answer;
                        const isPick = a?.response === String(oi);
                        return (
                          <li
                            key={oi}
                            className={cn(
                              "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm",
                              isAnswer ? "bg-emerald-50 font-semibold text-emerald-800 ring-1 ring-emerald-200" : isPick ? "bg-rose-50 text-rose-800 ring-1 ring-rose-200" : "text-muted-foreground"
                            )}
                          >
                            <span className="font-bold">{LETTERS[oi]}</span> <Rich>{opt}</Rich>
                            {isAnswer && <CheckCircle2Icon className="ml-auto size-4 shrink-0" />}
                            {isPick && !isAnswer && <span className="ml-auto text-xs">your answer</span>}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <div className="space-y-2.5 text-sm">
                      <div className="rounded-xl bg-muted/60 p-3">
                        <p className="mb-1 text-xs font-semibold text-muted-foreground">Your answer</p>
                        <p className="whitespace-pre-wrap">{a?.response || "—"}</p>
                      </div>
                      {(parseList(a?.hits).length > 0 || parseList(a?.misses).length > 0) && (
                        <div className="flex flex-wrap gap-1.5">
                          {parseList(a?.hits).map((h) => (
                            <span key={h} className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">✓ {h}</span>
                          ))}
                          {parseList(a?.misses).map((m) => (
                            <span key={m} className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-medium text-rose-800">✗ {m}</span>
                          ))}
                        </div>
                      )}
                      {a?.feedback && <p className="font-medium text-primary">💬 <Rich>{a.feedback}</Rich></p>}
                      <div className="rounded-xl bg-emerald-50 p-3 text-emerald-900">
                        <p className="mb-1 text-xs font-semibold">Model answer</p>
                        <p><Rich>{q.answer}</Rich></p>
                      </div>
                    </div>
                  )}
                  {q.explanation && (
                    <p className="rounded-xl bg-primary/5 p-3 text-sm text-foreground/80">
                      <span className="font-semibold text-primary">Why: </span><Rich>{q.explanation}</Rich>
                    </p>
                  )}
                  {a && !ok && (
                    <Button asChild variant="secondary" size="sm" className="h-9">
                      <Link href={`/tutor?explain=${a.id}`}><MessageCircleIcon /> Explain this answer</Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
