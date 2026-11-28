"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, FlameIcon, HeartIcon, Loader2Icon, MessageCircleIcon, Volume2Icon, VolumeXIcon, XIcon, ZapIcon } from "lucide-react";
import { submitAttempt } from "@/app/actions/practise";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Rich } from "@/components/rich-text";
import { cn } from "@/lib/utils";

export type LessonQ = { id: string; topic: string; text: string; options: string[]; answer: number; explanation: string };

const PRAISE = ["Nice!", "Great job!", "Brilliant!", "You got it!", "Excellent!", "Spot on!", "Amazing!"];
const LETTERS = ["A", "B", "C", "D"];

/* ---- tiny WebAudio sound effects (no files to download) ---- */
let ctx: AudioContext | null = null;
function tone(freqs: number[], dur = 0.12, type: OscillatorType = "sine", gap = 0.09) {
  try {
    ctx ??= new AudioContext();
    freqs.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = type;
      o.frequency.value = f;
      const t = ctx!.currentTime + i * gap;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ctx!.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    });
  } catch {}
}
const sfx = {
  correct: () => tone([660, 880], 0.14),
  wrong: () => tone([220, 165], 0.18, "triangle", 0.12),
  done: () => tone([523, 659, 784, 1047], 0.16, "sine", 0.11),
};

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        dur: 2.2 + Math.random() * 1.6,
        color: ["#14b8a6", "#f59e0b", "#0d9488", "#fbbf24", "#5eead4", "#f43f5e", "#38bdf8"][i % 7],
        size: 6 + Math.random() * 7,
        rot: Math.random() * 360,
      })),
    []
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-[-20px] block rounded-sm"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.6,
            background: p.color,
            transform: `rotate(${p.rot}deg)`,
            animation: `confetti ${p.dur}s cubic-bezier(.25,.6,.4,1) ${p.delay}s forwards`,
          }}
        />
      ))}
    </div>
  );
}

type Result = { xp: number; correct: number; total: number; score: number; streak: number; todayXp: number; dailyGoal: number; url: string };

export function LessonRunner({
  attemptId,
  title,
  kind,
  courseId,
  questions,
  alreadySubmitted = false,
}: {
  alreadySubmitted?: boolean;
  attemptId: string;
  title: string;
  kind: string;
  courseId: string | null;
  questions: LessonQ[];
}) {
  const router = useRouter();
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [hearts, setHearts] = useState(3);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [xp, setXp] = useState(0);
  const [praise, setPraise] = useState(PRAISE[0]);
  const [muted, setMuted] = useState(false);
  const [phase, setPhase] = useState<"play" | "saving" | "done" | "out">("play");
  const [result, setResult] = useState<Result | null>(null);
  const [shake, setShake] = useState(false);
  const started = useRef(Date.now());
  const doneRef = useRef(false);

  const q = questions[idx];
  const correct = picked === q?.answer;
  const progress = ((idx + (checked ? 1 : 0)) / questions.length) * 100;
  const back = courseId ? `/courses/${courseId}` : "/home";

  // opening an already-finished lesson (e.g. back button) goes to its review
  useEffect(() => {
    if (alreadySubmitted && !doneRef.current) router.replace(`/practise/attempts/${attemptId}/results`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try { setMuted(localStorage.getItem("aeon-mute") === "1"); } catch {}
  }, []);
  const play = useCallback((k: keyof typeof sfx) => { if (!muted) sfx[k](); }, [muted]);

  const finish = useCallback(
    async (finalAnswers: Record<string, string>, outOfHearts: boolean) => {
      if (doneRef.current) return;
      doneRef.current = true;
      setPhase("saving");
      const res = await submitAttempt(attemptId, { answers: finalAnswers, flagged: [], auto: false });
      if (res.error || !res.url) {
        doneRef.current = false;
        setPhase("play");
        return;
      }
      setResult(res as Result);
      setPhase(outOfHearts ? "out" : "done");
      if (!outOfHearts) play("done");
      router.prefetch(back);
    },
    [attemptId, back, play, router]
  );

  const check = useCallback(() => {
    if (picked == null || checked) return;
    const ok = picked === q.answer;
    const nextAnswers = { ...answers, [q.id]: String(picked) };
    setAnswers(nextAnswers);
    setChecked(true);
    if (ok) {
      play("correct");
      const c = combo + 1;
      setCombo(c);
      setBestCombo((b) => Math.max(b, c));
      setXp((x) => x + 10 + (c >= 3 ? 5 : 0));
      setPraise(c >= 3 ? `${c} in a row! 🔥` : PRAISE[Math.floor(Math.random() * PRAISE.length)]);
    } else {
      play("wrong");
      setCombo(0);
      setHearts((h) => h - 1);
      setShake(true);
      setTimeout(() => setShake(false), 450);
      try { navigator.vibrate?.(120); } catch {}
    }
  }, [answers, checked, combo, picked, play, q]);

  const next = useCallback(() => {
    if (!checked) return;
    if (hearts <= 0) return void finish(answers, true);
    if (idx === questions.length - 1) return void finish(answers, false);
    setIdx((i) => i + 1);
    setPicked(null);
    setChecked(false);
  }, [answers, checked, finish, hearts, idx, questions.length]);

  // keyboard: 1-4 / A-D to pick, Enter to check/continue
  useEffect(() => {
    if (phase !== "play") return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const i = "abcd".indexOf(k) >= 0 ? "abcd".indexOf(k) : "1234".indexOf(k);
      if (i >= 0 && !checked && q.options[i]) setPicked(i);
      if (e.key === "Enter") (checked ? next : check)();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [check, checked, next, phase, q]);

  /* ---------- end screens ---------- */
  if (phase === "done" || phase === "out") {
    const r = result!;
    const mins = Math.max(1, Math.round((Date.now() - started.current) / 60000));
    const passed = phase === "done";
    const goalPct = Math.min(100, Math.round((r.todayXp / r.dailyGoal) * 100));
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-b from-stone-50 to-background px-5 py-10 text-center">
        {passed && r.score >= 60 && <Confetti />}
        <div className="animate-rise w-full max-w-md space-y-6">
          <div className="text-7xl">{passed ? (r.score === 100 ? "🏆" : r.score >= 60 ? "🎉" : "💪") : "💔"}</div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {passed ? (r.score === 100 ? "Perfect lesson!" : r.score >= 60 ? "Lesson complete!" : "Lesson done — keep going!") : "Out of hearts"}
            </h1>
            <p className="mt-1 text-muted-foreground">{passed ? title : "Review the answers and try again — you've got this."}</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Total XP" value={`+${r.xp}`} cls="border-amber-300 bg-amber-50 text-amber-700" icon={<ZapIcon className="size-4" />} />
            <Stat label="Accuracy" value={`${r.score}%`} cls="border-emerald-300 bg-emerald-50 text-emerald-700" icon={<CheckIcon className="size-4" />} />
            <Stat label="Streak" value={`${r.streak} day${r.streak === 1 ? "" : "s"}`} cls="border-orange-300 bg-orange-50 text-orange-600" icon={<FlameIcon className="size-4" />} />
          </div>
          <div className="rounded-2xl border bg-card p-4 text-left">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-bold">Daily goal</span>
              <span className="font-semibold tabular-nums text-muted-foreground">{r.todayXp}/{r.dailyGoal} XP</span>
            </div>
            <Progress value={goalPct} className="h-3" />
            <p className="mt-2 text-xs text-muted-foreground">
              {goalPct >= 100 ? "🎯 Daily goal reached! Come back tomorrow to grow your streak." : `${r.dailyGoal - r.todayXp} XP to go today.`}
              {bestCombo >= 3 && ` Best combo: ${bestCombo} in a row.`} · {mins} min
            </p>
          </div>
          <div className="grid gap-2">
            <Button asChild size="lg" className="h-14 rounded-2xl border-b-4 border-stone-800 text-base font-semibold uppercase tracking-wide active:translate-y-0.5 active:border-b-2">
              <Link href={back}>Continue</Link>
            </Button>
            <Button asChild variant="ghost" size="lg">
              <Link href={r.url}>Review answers</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- playing ---------- */
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* top bar */}
      <header className="pt-safe sticky top-0 z-10 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-3 px-4">
          <Link href={back} aria-label="Quit lesson" className="grid size-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted">
            <XIcon />
          </Link>
          <Progress value={progress} className="h-4 flex-1 rounded-full [&>*]:rounded-full [&>*]:transition-all [&>*]:duration-500" />
          <div className="flex items-center gap-1 font-semibold text-rose-500 tabular-nums" aria-label={`${hearts} hearts left`}>
            <HeartIcon className={cn("size-6 fill-current transition-transform", shake && "scale-125")} /> {hearts}
          </div>
          <button
            type="button"
            onClick={() => {
              setMuted((m) => {
                try { localStorage.setItem("aeon-mute", m ? "0" : "1"); } catch {}
                return !m;
              });
            }}
            aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            className="grid size-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted"
          >
            {muted ? <VolumeXIcon className="size-5" /> : <Volume2Icon className="size-5" />}
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-4 pb-48">
        <div className="mb-4 flex items-center gap-2 text-sm">
          <span className="rounded-full bg-primary/10 px-3 py-1 font-bold text-primary">{kind === "challenge" ? "⚡ Daily challenge" : q.topic}</span>
          {combo >= 2 && (
            <span key={combo} className="animate-rise flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 font-bold text-orange-600">
              <FlameIcon className="size-4" /> {combo} combo
            </span>
          )}
          <span className="ml-auto flex items-center gap-1 font-bold text-amber-600 tabular-nums"><ZapIcon className="size-4" /> {xp} XP</span>
        </div>

        <h1 key={q.id} className="animate-rise text-2xl leading-snug font-semibold md:text-3xl"><Rich>{q.text}</Rich></h1>

        <div className={cn("mt-6 grid gap-3", shake && "animate-[shake_0.4s_ease-in-out]")} role="radiogroup">
          {q.options.map((opt, i) => {
            const isPick = picked === i;
            const isAnswer = checked && i === q.answer;
            const isWrongPick = checked && isPick && !correct;
            return (
              <button
                key={`${q.id}-${i}`}
                type="button"
                role="radio"
                aria-checked={isPick}
                disabled={checked}
                onClick={() => setPicked(i)}
                style={{ animationDelay: `${i * 60}ms` }}
                className={cn(
                  "animate-rise flex min-h-16 items-center gap-3 rounded-2xl border-2 border-b-4 px-4 py-3 text-left text-base font-semibold transition-all",
                  "active:translate-y-0.5 active:border-b-2 disabled:active:translate-y-0",
                  !checked && !isPick && "border-border bg-card hover:bg-muted/60",
                  !checked && isPick && "border-sky-400 bg-sky-50 text-sky-900",
                  isAnswer && "border-emerald-500 bg-emerald-50 text-emerald-900",
                  isWrongPick && "border-rose-400 bg-rose-50 text-rose-900",
                  checked && !isAnswer && !isWrongPick && "opacity-50"
                )}
              >
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-xl border-2 text-sm font-semibold",
                    isAnswer ? "border-emerald-500 bg-emerald-500 text-white" : isWrongPick ? "border-rose-400 bg-rose-400 text-white" : isPick ? "border-sky-400 text-sky-600" : "text-muted-foreground"
                  )}
                >
                  {isAnswer ? <CheckIcon className="size-5" /> : isWrongPick ? <XIcon className="size-5" /> : LETTERS[i]}
                </span>
                <Rich>{opt}</Rich>
              </button>
            );
          })}
        </div>
      </main>

      {/* bottom check / feedback sheet */}
      <footer
        className={cn(
          "pb-safe fixed inset-x-0 bottom-0 z-20 border-t-2 transition-colors duration-300",
          !checked ? "bg-background" : correct ? "border-emerald-200 bg-emerald-100" : "border-rose-200 bg-rose-100"
        )}
      >
        <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center">
          {checked && (
            <div className="animate-rise flex flex-1 items-start gap-3">
              <span className={cn("grid size-12 shrink-0 place-items-center rounded-full bg-white", correct ? "text-emerald-500" : "text-rose-500")}>
                {correct ? <CheckIcon className="size-7" strokeWidth={3} /> : <XIcon className="size-7" strokeWidth={3} />}
              </span>
              <div className="min-w-0">
                <p className={cn("text-xl font-semibold", correct ? "text-emerald-700" : "text-rose-700")}>
                  {correct ? praise : "Not quite"}
                </p>
                {!correct && (
                  <p className="text-sm font-semibold text-rose-800">Correct answer: <Rich>{q.options[q.answer]}</Rich></p>
                )}
                {q.explanation && <p className={cn("mt-0.5 line-clamp-3 text-sm", correct ? "text-emerald-800" : "text-rose-800")}><Rich>{q.explanation}</Rich></p>}
                {!correct && (
                  <Link href="/tutor" className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-rose-700 underline-offset-2 hover:underline">
                    <MessageCircleIcon className="size-3.5" /> Ask the tutor
                  </Link>
                )}
              </div>
            </div>
          )}
          {phase === "saving" ? (
            <Button disabled size="lg" className="h-14 rounded-2xl text-base font-semibold uppercase md:w-48">
              <Loader2Icon className="animate-spin" /> Saving
            </Button>
          ) : !checked ? (
            <Button
              size="lg"
              disabled={picked == null}
              onClick={check}
              className="h-14 w-full rounded-2xl border-b-4 border-stone-800 text-base font-semibold uppercase tracking-wide active:translate-y-0.5 active:border-b-2 disabled:border-b-0 disabled:bg-muted disabled:text-muted-foreground md:ml-auto md:w-48"
            >
              Check
            </Button>
          ) : (
            <Button
              size="lg"
              onClick={next}
              className={cn(
                "h-14 w-full rounded-2xl border-b-4 text-base font-semibold uppercase tracking-wide active:translate-y-0.5 active:border-b-2 md:w-48",
                correct ? "border-emerald-700 bg-emerald-500 hover:bg-emerald-500/90" : "border-rose-700 bg-rose-500 text-white hover:bg-rose-500/90"
              )}
            >
              {hearts <= 0 ? "Finish" : idx === questions.length - 1 ? "Finish" : "Continue"}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}

function Stat({ label, value, cls, icon }: { label: string; value: string; cls: string; icon: React.ReactNode }) {
  return (
    <div className={cn("rounded-2xl border-2 p-3", cls)}>
      <p className="flex items-center justify-center gap-1 text-[11px] font-semibold uppercase tracking-wide">{icon} {label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
