import Link from "next/link";
import { ArrowLeftIcon, ArrowRightIcon, RefreshCwIcon, TrendingUpIcon, XCircleIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { STRONG, WEAK, topicHistory } from "@/lib/mastery";
import { videosFor } from "@/lib/videos";
import { cn } from "@/lib/utils";
import { Illustration, PageHeader } from "@/components/common";
import { Sparkline } from "@/components/insights/charts";
import { PractiseWeakButton, VideoCard } from "@/components/insights/weak-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Rich } from "@/components/rich-text";
import { Progress } from "@/components/ui/progress";

export const metadata = { title: "Weak topics" };

function tone(m: number) {
  return m < WEAK ? { label: "Weak", cls: "bg-rose-100 text-rose-700", text: "text-rose-600" } : m > STRONG ? { label: "Strong", cls: "bg-emerald-100 text-emerald-700", text: "text-emerald-600" } : { label: "Improving", cls: "bg-amber-100 text-amber-800", text: "text-amber-600" };
}

export default async function WeakTopicsPage({ searchParams }: { searchParams: Promise<{ alt?: string }> }) {
  const { alt } = await searchParams;
  const user = await requireUser();
  const [rows, courses, history, done, missed] = await Promise.all([
    db.topicMastery.findMany({ where: { userId: user.id }, orderBy: { mastery: "asc" } }),
    db.course.findMany({ where: { userId: user.id }, select: { id: true, code: true, title: true } }),
    topicHistory(user.id),
    db.videoProgress.findMany({ where: { userId: user.id }, select: { videoId: true } }),
    db.attemptAnswer.groupBy({
      by: ["questionId"],
      where: { attempt: { userId: user.id }, correct: false },
      _count: { questionId: true },
      orderBy: { _count: { questionId: "desc" } },
      take: 6,
    }),
  ]);
  const courseOf = (k: string) => courses.find((c) => c.id === k);
  const doneSet = new Set(done.map((d) => d.videoId));
  const weak = rows.filter((r) => r.mastery < WEAK);
  const strong = rows.filter((r) => r.mastery > STRONG).sort((a, b) => b.mastery - a.mastery);
  const middle = rows.filter((r) => r.mastery >= WEAK && r.mastery <= STRONG);
  const missedQs = await db.question.findMany({ where: { id: { in: missed.map((m) => m.questionId) } }, select: { id: true, text: true, topic: true } });

  // videos for the top weak topics (alternatives when ?alt=<topic key>)
  const focus = weak.slice(0, 4);
  const videoLists = await Promise.all(
    focus.map(async (t) => {
      const key = `${t.courseKey}::${t.topic}`;
      const course = courseOf(t.courseKey)?.title ?? "";
      const first = await videosFor(t.topic, course, 3);
      const list = alt === key ? await videosFor(t.topic, course, 3, first.map((v) => v.id)) : first;
      return { key, list: list.map((v) => ({ ...v, done: doneSet.has(v.id) })) };
    })
  );

  if (!rows.length) {
    return (
      <div className="stagger space-y-6">
        <PageHeader title="Weak topics" description="AEON finds where you lose marks after every exam." />
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <Illustration name="practise" className="w-56" />
            <p className="text-lg font-bold">Take your first practice exam</p>
            <p className="text-sm text-muted-foreground">Your topic mastery appears here once you&apos;ve answered some questions.</p>
            <Button asChild className="mt-2"><Link href="/practise">Go to Practise</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="stagger space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link href="/practise"><ArrowLeftIcon /> Back to practice</Link>
      </Button>
      <PageHeader title="Weak topics" description="Updated after every exam. Fix the red ones first." />

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-stone-600 via-stone-700 to-stone-800 p-6 text-white">
        <div className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-white/10 blur-xl" />
        <div className="relative grid items-center gap-4 md:grid-cols-[1fr_auto]">
          <div>
            <p className="text-sm text-white/75">Focus for today</p>
            <p className="mt-1 text-2xl font-semibold">
              {weak.length ? `${weak.length} weak topic${weak.length > 1 ? "s" : ""} to fix` : "No weak topics — great work! 🎉"}
            </p>
            <p className="mt-1 text-white/80">
              {weak.length ? weak.slice(0, 3).map((w) => w.topic).join(" · ") : "Keep practising to stay sharp."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge className="bg-rose-400/25 text-white">{weak.length} weak</Badge>
              <Badge className="bg-amber-300/25 text-white">{middle.length} improving</Badge>
              <Badge className="bg-emerald-300/25 text-white">{strong.length} strong</Badge>
            </div>
          </div>
          <PractiseWeakButton className="md:w-64 [&_button]:bg-white [&_button]:text-stone-800 [&_button:hover]:bg-white/90" />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {focus.map((t) => {
            const key = `${t.courseKey}::${t.topic}`;
            const vids = videoLists.find((v) => v.key === key)?.list ?? [];
            const hist = history.get(key) ?? [];
            return (
              <Card key={key} className="rounded-2xl">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="font-bold">{t.topic}</CardTitle>
                      <CardDescription>{courseOf(t.courseKey)?.code ?? "Snap & Quiz"} · {t.attempts} attempt{t.attempts > 1 ? "s" : ""}</CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Sparkline values={hist} />
                      <Badge className={tone(t.mastery).cls}>{tone(t.mastery).label} · {Math.round(t.mastery)}%</Badge>
                    </div>
                  </div>
                  <Progress value={t.mastery} className="mt-2 h-2" />
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm font-semibold">Recommended videos</p>
                  <div className="grid gap-2">
                    {vids.map((v) => <VideoCard key={v.id} v={v} topic={t.topic} />)}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button asChild variant="ghost">
                      <Link href={alt === key ? "/weak-topics" : `/weak-topics?alt=${encodeURIComponent(key)}`} scroll={false}>
                        <RefreshCwIcon /> {alt === key ? "Back to top picks" : "Show alternative videos"}
                      </Link>
                    </Button>
                    {t.courseKey !== "none" && (
                      <PractiseWeakButton topic={t.topic} courseKey={t.courseKey} label="Practise this topic" size="default" variant="secondary" />
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {weak.length === 0 && (
            <Card className="rounded-2xl">
              <CardContent className="flex flex-col items-center gap-2 py-6 text-center">
                <Illustration name="graduate" className="w-48" />
                <p className="font-bold">Nothing below 50%. Brilliant!</p>
                <Button asChild variant="secondary"><Link href="/practise">Back to practice <ArrowRightIcon /></Link></Button>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card className="rounded-2xl">
            <CardHeader><CardTitle className="font-bold">All topics</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {[...weak, ...middle, ...strong].map((t) => {
                const tn = tone(t.mastery);
                const hist = history.get(`${t.courseKey}::${t.topic}`) ?? [];
                const delta = hist.length > 1 ? hist[hist.length - 1] - hist[0] : 0;
                return (
                  <div key={t.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0 truncate font-medium">{t.topic}</span>
                      <span className={cn("shrink-0 font-bold tabular-nums", tn.text)}>{Math.round(t.mastery)}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Progress value={t.mastery} className="h-1.5" />
                      {delta !== 0 && (
                        <span className={cn("flex shrink-0 items-center text-[11px] font-semibold", delta > 0 ? "text-emerald-600" : "text-rose-600")}>
                          <TrendingUpIcon className={cn("size-3", delta < 0 && "rotate-180")} /> {delta > 0 ? "+" : ""}{delta}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">{courseOf(t.courseKey)?.code ?? "Snap"} · {tn.label}</p>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {missedQs.length > 0 && (
            <Card className="rounded-2xl">
              <CardHeader><CardTitle className="font-bold">Frequently missed</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {missed.map((m) => {
                  const q = missedQs.find((x) => x.id === m.questionId);
                  if (!q) return null;
                  return (
                    <div key={m.questionId} className="rounded-2xl bg-muted/50 p-3">
                      <p className="line-clamp-2 text-sm font-medium"><Rich>{q.text}</Rich></p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <XCircleIcon className="size-3.5 text-rose-500" /> Missed {m._count.questionId}× · {q.topic}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
