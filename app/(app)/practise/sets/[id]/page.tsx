import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, PlayIcon, SparklesIcon, WifiOffIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseList, cn, MODE_LABEL } from "@/lib/utils";
import { startAttempt } from "@/app/actions/practise";
import { SubmitButton } from "@/components/common";
import { QuestionCard } from "@/components/practise/question-card";
import { DeleteSetButton, SetMetaForm } from "@/components/practise/set-forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Review questions" };


export default async function SetPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fresh?: string }>;
}) {
  const { id } = await params;
  const { fresh } = await searchParams;
  const user = await requireUser();
  const set = await db.questionSet.findFirst({
    where: { id, userId: user.id },
    include: {
      questions: { orderBy: { order: "asc" } },
      attempts: { where: { submittedAt: { not: null } }, orderBy: { submittedAt: "desc" }, take: 5 },
      course: true,
    },
  });
  if (!set) notFound();
  const n = set.questions.length;

  return (
    <div className="stagger space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/practise"><ArrowLeftIcon /> Practise</Link>
      </Button>

      {fresh && (
        <div className={cn("flex items-center gap-3 rounded-3xl p-4 ring-1", fresh === "ai" ? "bg-primary/10 ring-primary/20" : "bg-amber-50 ring-amber-200")}>
          {fresh === "ai" ? <SparklesIcon className="size-5 text-primary" /> : <WifiOffIcon className="size-5 text-amber-700" />}
          <p className="text-sm">
            {fresh === "ai"
              ? `AI wrote ${n} questions from your notes. Review and edit them, then start the exam.`
              : `Offline mode built ${n} questions from your notes. Add GEMINI_API_KEY for exam-quality questions.`}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">{set.title}</h1>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">{MODE_LABEL[set.mode] ?? set.mode}</Badge>
            <Badge variant="outline" className="capitalize">{set.difficulty}</Badge>
            <Badge variant="outline">{n} questions</Badge>
            <Badge variant="outline">{set.timeLimit} min</Badge>
            {set.source === "past" && <Badge className="bg-amber-100 text-amber-800">Past questions</Badge>}
            {set.source === "snap" && <Badge className="bg-amber-100 text-amber-800">Snap & Quiz</Badge>}
          </div>
        </div>
        <form action={startAttempt} className="w-full sm:w-auto">
          <input type="hidden" name="setId" value={set.id} />
          <SubmitButton size="lg" className="w-full shadow-lg shadow-primary/25 sm:w-auto" pendingText="Starting…">
            <PlayIcon /> Start exam · {set.timeLimit} min
          </SubmitButton>
        </form>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {set.questions.map((q, i) => (
            <QuestionCard
              key={q.id + q.text + q.answer + q.options}
              index={i}
              q={{
                id: q.id,
                topic: q.topic,
                text: q.text,
                options: q.options ? parseList(q.options) : null,
                answer: q.answer,
                keyPoints: parseList(q.keyPoints),
                explanation: q.explanation,
              }}
            />
          ))}
          {n === 0 && <p className="py-8 text-center text-muted-foreground">No questions left in this set.</p>}
        </div>

        <div className="space-y-4">
          <Card className="rounded-3xl">
            <CardHeader><CardTitle className="font-bold">Attempts</CardTitle></CardHeader>
            <CardContent className="space-y-1 px-2">
              {set.attempts.length === 0 && <p className="px-2 text-sm text-muted-foreground">Not attempted yet.</p>}
              {set.attempts.map((a) => (
                <Link key={a.id} href={`/practise/attempts/${a.id}/results`} className="flex min-h-12 items-center justify-between rounded-xl px-2 hover:bg-muted">
                  <span className="text-sm">{a.submittedAt!.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  <Badge className={cn((a.score ?? 0) >= 75 ? "bg-emerald-100 text-emerald-700" : (a.score ?? 0) >= 50 ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-700")}>
                    {Math.round(a.score ?? 0)}%
                  </Badge>
                </Link>
              ))}
            </CardContent>
          </Card>
          <Card className="rounded-3xl">
            <CardHeader><CardTitle className="font-bold">Settings</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <SetMetaForm key={set.title + set.timeLimit} id={set.id} title={set.title} timeLimit={set.timeLimit} />
              <DeleteSetButton id={set.id} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
