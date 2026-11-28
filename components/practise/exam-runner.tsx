"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftIcon, ArrowRightIcon, BookmarkIcon, ClockIcon, Loader2Icon, SendIcon } from "lucide-react";
import { toast } from "sonner";
import { submitAttempt } from "@/app/actions/practise";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { Rich } from "@/components/rich-text";
import { Overlay } from "@/components/common";

export type RunnerQuestion = { id: string; topic: string; text: string; options: string[] | null };

const LETTERS = ["A", "B", "C", "D"];

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function ExamRunner({
  attemptId,
  title,
  deadline,
  questions,
}: {
  attemptId: string;
  title: string;
  deadline: number; // epoch ms
  questions: RunnerQuestion[];
}) {
  const router = useRouter();
  const storeKey = `aeon-attempt-${attemptId}`;
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [submitting, setSubmitting] = useState<null | "manual" | "auto">(null);
  const submittedRef = useRef(false);

  // restore progress (survives refresh / app switch on mobile)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || "null");
      if (saved) {
        setAnswers(saved.answers ?? {});
        setFlagged(saved.flagged ?? []);
        setIdx(saved.idx ?? 0);
      }
    } catch {}
  }, [storeKey]);
  useEffect(() => {
    try {
      localStorage.setItem(storeKey, JSON.stringify({ answers, flagged, idx }));
    } catch {}
  }, [answers, flagged, idx, storeKey]);

  const submit = useCallback(
    async (auto: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(auto ? "auto" : "manual");
      if (auto) toast.warning("Time's up! Submitting your answers…");
      const res = await submitAttempt(attemptId, { answers, flagged, auto });
      if (res.error || !res.url) {
        submittedRef.current = false;
        setSubmitting(null);
        toast.error(res.error ?? "Could not submit. Check your connection and try again.");
        return;
      }
      try {
        localStorage.removeItem(storeKey);
      } catch {}
      router.replace(res.url);
    },
    [answers, flagged, attemptId, router, storeKey]
  );

  const remaining = deadline - now;
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (remaining <= 0 && !submittedRef.current) void submit(true);
  }, [remaining, submit]);

  const q = questions[idx];
  const answeredCount = useMemo(() => questions.filter((x) => (answers[x.id] ?? "").trim()).length, [answers, questions]);
  const unanswered = questions.length - answeredCount;
  const isFlagged = flagged.includes(q.id);
  const urgent = remaining < 60_000;

  const choose = (v: string) => setAnswers((a) => ({ ...a, [q.id]: v }));
  const go = (i: number) => setIdx(Math.min(questions.length - 1, Math.max(0, i)));
  const toggleFlag = () => setFlagged((f) => (f.includes(q.id) ? f.filter((x) => x !== q.id) : [...f, q.id]));

  // keyboard shortcuts on desktop: A-D / 1-4 to answer, arrows to move, F to flag
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      if (q.options) {
        const i = "abcd".indexOf(k) >= 0 ? "abcd".indexOf(k) : "1234".indexOf(k);
        if (i >= 0) choose(String(i));
      }
      if (e.key === "ArrowRight") go(idx + 1);
      if (e.key === "ArrowLeft") go(idx - 1);
      if (k === "f") toggleFlag();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const navGrid = (
    <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-5">
      {questions.map((x, i) => {
        const answered = !!(answers[x.id] ?? "").trim();
        const flag = flagged.includes(x.id);
        return (
          <button
            key={x.id}
            type="button"
            onClick={() => go(i)}
            aria-label={`Question ${i + 1}${answered ? ", answered" : ""}${flag ? ", marked for review" : ""}`}
            className={cn(
              "relative grid h-10 place-items-center rounded-xl text-sm font-bold transition-all",
              answered ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent",
              i === idx && "ring-2 ring-primary ring-offset-2 ring-offset-background",
              flag && !answered && "bg-amber-100 text-amber-800"
            )}
          >
            {i + 1}
            {flag && <span className="absolute -top-1 -right-1 size-3 rounded-full bg-amber-400 ring-2 ring-background" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* sticky exam bar */}
      <div className="sticky top-14 z-20 -mx-4 border-b bg-background/90 px-4 py-3 backdrop-blur-xl md:-mx-6 md:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{title}</p>
            <div className="mt-1.5 flex items-center gap-2">
              <Progress value={(answeredCount / questions.length) * 100} className="h-1.5" />
              <span className="shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">
                {answeredCount}/{questions.length}
              </span>
            </div>
          </div>
          <div
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3 py-2 font-mono text-base font-bold tabular-nums",
              urgent ? "animate-pulse bg-rose-100 text-rose-700" : "bg-primary/10 text-primary"
            )}
            aria-live="polite"
          >
            <ClockIcon className="size-4" /> {fmt(remaining)}
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={!!submitting} className="hidden sm:inline-flex">
                <SendIcon /> Submit
              </Button>
            </AlertDialogTrigger>
            <SubmitDialog unanswered={unanswered} flagged={flagged.length} onConfirm={() => submit(false)} />
          </AlertDialog>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <div className="-mx-1 overflow-x-auto px-1 pb-1 lg:hidden">{navGrid}</div>

          <Card key={q.id} className="animate-rise rounded-2xl">
            <CardContent className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">Question {idx + 1} of {questions.length}</Badge>
                <Badge variant="outline">{q.topic}</Badge>
                {isFlagged && <Badge className="bg-amber-100 text-amber-800">Marked for review</Badge>}
              </div>
              <p className="text-lg leading-relaxed font-semibold md:text-xl"><Rich>{q.text}</Rich></p>

              {q.options ? (
                <div className="grid gap-2.5" role="radiogroup">
                  {q.options.map((opt, i) => {
                    const selected = answers[q.id] === String(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => choose(String(i))}
                        className={cn(
                          "flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-all active:scale-[0.99]",
                          selected
                            ? "border-primary bg-primary/10 shadow-md shadow-primary/10"
                            : "border-border hover:border-primary/40 hover:bg-muted/50"
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-8 shrink-0 place-items-center rounded-xl text-sm font-bold transition-colors",
                            selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                          )}
                        >
                          {LETTERS[i]}
                        </span>
                        <span className="font-medium"><Rich>{opt}</Rich></span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <Textarea
                    value={answers[q.id] ?? ""}
                    onChange={(e) => choose(e.target.value)}
                    placeholder="Type your answer. Cover the key points in your own words…"
                    className="min-h-44 rounded-2xl text-base"
                  />
                  <p className="text-xs text-muted-foreground">AI will mark this against the key points when you submit.</p>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-[auto_1fr_auto] gap-2">
            <Button variant="outline" size="lg" onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous question">
              <ArrowLeftIcon /> <span className="hidden sm:inline">Previous</span>
            </Button>
            <Button
              variant={isFlagged ? "secondary" : "ghost"}
              size="lg"
              onClick={toggleFlag}
              className={cn(isFlagged && "bg-amber-100 text-amber-800 hover:bg-amber-200")}
            >
              <BookmarkIcon className={cn(isFlagged && "fill-current")} /> {isFlagged ? "Marked" : "Mark for review"}
            </Button>
            {idx < questions.length - 1 ? (
              <Button size="lg" onClick={() => go(idx + 1)}>
                <span className="hidden sm:inline">Next</span> <ArrowRightIcon />
              </Button>
            ) : (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="lg" disabled={!!submitting}>
                    <SendIcon /> Submit
                  </Button>
                </AlertDialogTrigger>
                <SubmitDialog unanswered={unanswered} flagged={flagged.length} onConfirm={() => submit(false)} />
              </AlertDialog>
            )}
          </div>
        </div>

        <aside className="hidden lg:block">
          <Card className="sticky top-28 rounded-2xl">
            <CardContent className="space-y-4">
              <p className="font-bold">Questions</p>
              {navGrid}
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <p className="flex items-center gap-2"><span className="size-3 rounded bg-primary" /> Answered</p>
                <p className="flex items-center gap-2"><span className="size-3 rounded bg-amber-300" /> Marked for review</p>
                <p className="flex items-center gap-2"><span className="size-3 rounded bg-muted ring-1 ring-border" /> Not answered</p>
              </div>
              <p className="text-xs text-muted-foreground">Shortcuts: A–D to answer, ← → to move, F to mark.</p>
            </CardContent>
          </Card>
        </aside>
      </div>

      {submitting && (
        <Overlay>
          <div className="animate-rise flex flex-col items-center gap-3 rounded-2xl bg-card p-8 text-center shadow-2xl">
            <Loader2Icon className="size-10 animate-spin text-primary" />
            <p className="text-lg font-bold">{submitting === "auto" ? "Time's up!" : "Marking your answers…"}</p>
            <p className="text-sm text-muted-foreground">
              {questions.some((x) => !x.options) ? "AI is grading your written answers." : "Almost done."}
            </p>
          </div>
        </Overlay>
      )}
    </div>
  );
}

function SubmitDialog({ unanswered, flagged, onConfirm }: { unanswered: number; flagged: number; onConfirm: () => void }) {
  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Submit your exam?</AlertDialogTitle>
        <AlertDialogDescription>
          {unanswered > 0 ? `You have ${unanswered} unanswered question${unanswered > 1 ? "s" : ""}. ` : "All questions answered. "}
          {flagged > 0 ? `${flagged} marked for review.` : ""}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep going</AlertDialogCancel>
        <AlertDialogAction onClick={onConfirm}>Submit now</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
