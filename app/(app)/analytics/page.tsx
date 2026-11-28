import Link from "next/link";
import { BarChart3Icon, BookOpenIcon, HistoryIcon, TargetIcon, TrophyIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { STRONG, WEAK } from "@/lib/mastery";
import { cn } from "@/lib/utils";
import { Illustration, PageHeader } from "@/components/common";
import { ScoreLine } from "@/components/insights/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Analytics" };

const fmtDay = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default async function AnalyticsPage() {
  const user = await requireUser();
  const [attempts, mastery, courses] = await Promise.all([
    db.attempt.findMany({
      where: { userId: user.id, submittedAt: { not: null } },
      orderBy: { submittedAt: "asc" },
      include: { set: { select: { title: true, courseId: true } } },
    }),
    db.topicMastery.findMany({ where: { userId: user.id }, orderBy: { mastery: "desc" } }),
    db.course.findMany({ where: { userId: user.id }, orderBy: { code: "asc" }, select: { id: true, code: true, title: true } }),
  ]);

  if (!attempts.length) {
    return (
      <div className="stagger space-y-6">
        <PageHeader title="Analytics" description="Your progress, at a glance." />
        <Card className="rounded-3xl">
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <Illustration name="rocket" className="w-56" />
            <p className="text-lg font-bold">No exams yet</p>
            <p className="text-sm text-muted-foreground">Finish a practice exam and your charts appear here.</p>
            <Button asChild className="mt-2"><Link href="/practise">Start practising</Link></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const scores = attempts.map((a) => a.score ?? 0);
  const avg = scores.reduce((s, x) => s + x, 0) / scores.length;
  const best = Math.max(...scores);
  const recent = scores.slice(-3);
  const earlier = scores.slice(0, Math.max(1, scores.length - 3));
  const trend = recent.reduce((s, x) => s + x, 0) / recent.length - earlier.reduce((s, x) => s + x, 0) / earlier.length;
  const points = attempts.slice(-20).map((a) => ({ label: fmtDay(a.submittedAt!), score: a.score ?? 0, title: a.set.title }));

  const byCourse = courses
    .map((c) => {
      const list = attempts.filter((a) => a.set.courseId === c.id);
      return { ...c, n: list.length, avg: list.length ? list.reduce((s, a) => s + (a.score ?? 0), 0) / list.length : null };
    })
    .filter((c) => c.n > 0);

  const mastered = mastery.filter((m) => m.mastery > STRONG).length;

  return (
    <div className="stagger space-y-6">
      <PageHeader
        title="Analytics"
        description="Your scores, courses and topic mastery."
        action={<Button asChild variant="secondary"><Link href="/weak-topics"><TargetIcon /> Weak topics</Link></Button>}
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Average score", value: `${Math.round(avg)}%`, icon: BarChart3Icon, sub: trend >= 0 ? `▲ ${Math.round(trend)} pts recently` : `▼ ${Math.round(-trend)} pts recently`, up: trend >= 0 },
          { label: "Exams taken", value: String(attempts.length), icon: HistoryIcon, sub: `since ${fmtDay(attempts[0].submittedAt!)}` },
          { label: "Best score", value: `${Math.round(best)}%`, icon: TrophyIcon, sub: "personal best" },
          { label: "Topics mastered", value: `${mastered}/${mastery.length}`, icon: BookOpenIcon, sub: `above ${STRONG}%` },
        ].map(({ label, value, icon: Icon, sub, up }) => (
          <Card key={label} className="rounded-3xl">
            <CardContent className="space-y-2">
              <span className="grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
              <p className="text-3xl font-extrabold tabular-nums">{value}</p>
              <div>
                <p className="text-sm font-medium">{label}</p>
                <p className={cn("text-xs", up === undefined ? "text-muted-foreground" : up ? "text-emerald-600" : "text-rose-600")}>{sub}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="rounded-3xl lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-bold">Score history</CardTitle>
            <CardDescription>Last {points.length} exams · dashed line = 50% pass mark</CardDescription>
          </CardHeader>
          <CardContent>
            <ScoreLine points={points} />
            {/* Low-data / table view */}
            <div className="low-data-only grid-cols-1">
              <ul className="space-y-1 text-sm">
                {points.slice(-6).reverse().map((p, i) => (
                  <li key={i} className="flex justify-between gap-2"><span className="truncate">{p.label} · {p.title}</span><span className="font-bold tabular-nums">{Math.round(p.score)}%</span></li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle className="font-bold">By course</CardTitle>
            <CardDescription>Average exam score</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {byCourse.map((c) => (
              <div key={c.id} className="group space-y-1.5" title={`${c.code}: ${Math.round(c.avg ?? 0)}% over ${c.n} exams`}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold">{c.code}</span>
                  <span className="font-bold tabular-nums">{Math.round(c.avg ?? 0)}%</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-all duration-700 group-hover:bg-primary/80" style={{ width: `${Math.max(3, c.avg ?? 0)}%` }} />
                </div>
                <p className="text-xs text-muted-foreground">{c.n} exam{c.n > 1 ? "s" : ""} · {c.title}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-3xl">
        <CardHeader>
          <CardTitle className="font-bold">Topic mastery</CardTitle>
          <CardDescription>Recency-weighted: recent exams count more, so improvement shows fast.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-x-8 gap-y-3 md:grid-cols-2">
          {mastery.map((m) => {
            const status = m.mastery < WEAK ? { l: "Weak", c: "bg-rose-100 text-rose-700", bar: "bg-rose-400" } : m.mastery > STRONG ? { l: "Strong", c: "bg-emerald-100 text-emerald-700", bar: "bg-emerald-500" } : { l: "Improving", c: "bg-amber-100 text-amber-800", bar: "bg-amber-400" };
            return (
              <div key={m.id} className="space-y-1" title={`${m.topic}: ${Math.round(m.mastery)}% (last exam ${Math.round(m.lastScore)}%)`}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate font-medium">{m.topic}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge className={cn("h-5 text-[10px]", status.c)}>{status.l}</Badge>
                    <span className="w-10 text-right font-bold tabular-nums">{Math.round(m.mastery)}%</span>
                  </div>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className={cn("h-full rounded-full", status.bar)} style={{ width: `${Math.max(2, m.mastery)}%` }} />
                </div>
                <p className="text-[11px] text-muted-foreground">{courses.find((c) => c.id === m.courseKey)?.code ?? "Snap & Quiz"} · {m.attempts} exam{m.attempts > 1 ? "s" : ""}</p>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
