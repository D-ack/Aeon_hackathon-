"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { BookOpenIcon, CheckIcon, CrownIcon, FlagIcon, ListChecksIcon, Loader2Icon, MessageCircleIcon, StarIcon, TrophyIcon } from "lucide-react";
import { startCheckpoint, startCourseTest, startLesson } from "@/app/actions/learn";
import { FormMessage, Illustration, Overlay } from "@/components/common";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/components/common";

type Action = (s: ActionState, fd: FormData) => Promise<ActionState>;

function LaunchOverlay({ text }: { text: string }) {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <Overlay>
      <div className="animate-rise flex max-w-xs flex-col items-center gap-2 rounded-2xl bg-card p-8 text-center shadow-2xl">
        <Illustration name="rocket" className="w-40 animate-float" />
        <p className="text-lg font-semibold">{text}</p>
        <Loader2Icon className="size-6 animate-spin text-primary" />
      </div>
    </Overlay>
  );
}

function LaunchButton({ children, className, pendingText }: { children: React.ReactNode; className?: string; pendingText: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      size="lg"
      className={cn("h-12 w-full rounded-2xl border-b-4 border-stone-800 font-semibold uppercase tracking-wide active:translate-y-0.5 active:border-b-2", className)}
    >
      {pending ? <><Loader2Icon className="animate-spin" /> {pendingText}</> : children}
    </Button>
  );
}

export function LaunchForm({
  action, fields, children, overlay, pendingText = "Loading…", className, buttonClass,
}: {
  action: Action; fields: Record<string, string>; children: React.ReactNode; overlay: string; pendingText?: string; className?: string; buttonClass?: string;
}) {
  const [state, run] = useActionState(action, undefined);
  return (
    <form action={run} className={cn("space-y-2", className)}>
      <LaunchOverlay text={overlay} />
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <LaunchButton pendingText={pendingText} className={buttonClass}>{children}</LaunchButton>
      <FormMessage state={state} />
    </form>
  );
}

export type PathNode = { id: string; title: string; week: number | null; mastery: number | null; lessons: number };

const OFFSETS = [0, 52, 78, 52, 0, -52, -78, -52];

export function LearningPath({ courseId, courseCode, nodes, nextIdx }: { courseId: string; courseCode: string; nodes: PathNode[]; nextIdx: number }) {
  const [open, setOpen] = useState<number | null>(nextIdx);

  // interleave checkpoints after every 4 topics, then the final course test
  const items: ({ type: "topic"; i: number } | { type: "checkpoint"; upTo: number } | { type: "final" })[] = [];
  nodes.forEach((_, i) => {
    items.push({ type: "topic", i });
    if ((i + 1) % 4 === 0 && i < nodes.length - 1) items.push({ type: "checkpoint", upTo: i + 1 });
  });
  items.push({ type: "final" });

  return (
    <div className="relative mx-auto flex max-w-md flex-col items-center gap-5 py-4">
      {items.map((it, k) => {
        const x = OFFSETS[k % OFFSETS.length];
        if (it.type === "topic") {
          const n = nodes[it.i];
          const status = n.mastery == null ? "new" : n.mastery > 75 ? "mastered" : n.mastery >= 50 ? "learning" : "weak";
          const isNext = it.i === nextIdx;
          const isOpen = open === it.i;
          return (
            <div key={k} className="flex w-full flex-col items-center" style={{ transform: `translateX(${x}px)` }}>
              {isNext && !isOpen && (
                <span className="animate-bounce rounded-xl border-2 bg-card px-3 py-1 text-xs font-semibold uppercase text-primary shadow-sm">Start</span>
              )}
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : it.i)}
                aria-label={`${n.title}${n.mastery != null ? `, ${Math.round(n.mastery)}% mastery` : ""}`}
                className={cn(
                  "relative grid size-[72px] place-items-center rounded-full border-b-[6px] text-white shadow-md transition-transform active:translate-y-1 active:border-b-2",
                  status === "mastered" && "border-amber-600 bg-amber-400",
                  status === "learning" && "border-stone-800 bg-stone-500",
                  status === "weak" && "border-rose-700 bg-rose-400",
                  status === "new" && (isNext ? "border-stone-800 bg-stone-500 ring-4 ring-stone-200" : "border-slate-300 bg-slate-200 text-slate-400"),
                  isOpen && "scale-110"
                )}
              >
                {status === "mastered" ? <CrownIcon className="size-8 fill-current" /> : status === "new" ? <StarIcon className="size-8 fill-current" /> : <CheckIcon className="size-8" strokeWidth={3} />}
                {n.mastery != null && (
                  <span className="absolute -right-1 -bottom-1 rounded-full bg-card px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow ring-1 ring-border">
                    {Math.round(n.mastery)}%
                  </span>
                )}
              </button>
              <p className="mt-1.5 max-w-44 text-center text-xs font-bold leading-tight text-muted-foreground">{n.title}</p>
              {isOpen && (
                <div className="animate-rise z-10 mt-3 w-72 rounded-2xl border-2 border-b-4 bg-card p-4 text-left shadow-xl" style={{ transform: `translateX(${-x}px)` }}>
                  <p className="text-xs font-bold uppercase tracking-wide text-primary">
                    {n.week ? `Week ${n.week} · ` : ""}Topic {it.i + 1}
                  </p>
                  <p className="text-lg font-semibold leading-snug">{n.title}</p>
                  <p className="mb-3 text-sm text-muted-foreground">
                    {n.lessons ? `Quizzed ${n.lessons}× · ` : ""}Learn the topic, then a 5-question quiz
                  </p>
                  <Button asChild size="lg" className="h-11 w-full rounded-xl">
                    <Link href={`/courses/${courseId}/topics/${n.id}`}>
                      <BookOpenIcon /> {n.lessons ? "Review lesson + quiz" : "Learn, then quiz"}
                    </Link>
                  </Button>
                  <LaunchForm
                    action={startLesson}
                    fields={{ courseId, topic: n.title }}
                    overlay="Getting your quiz ready…"
                    pendingText="Loading"
                    className="mt-2"
                    buttonClass="h-11 rounded-xl border border-b border-input bg-card font-medium normal-case tracking-normal text-foreground hover:bg-accent active:border-b"
                  >
                    <ListChecksIcon /> Quiz only
                  </LaunchForm>
                  <Button asChild variant="ghost" size="sm" className="mt-1 w-full text-muted-foreground">
                    <Link href={`/tutor?q=${encodeURIComponent(`Help me understand ${n.title}`)}`}><MessageCircleIcon /> Ask the tutor about this</Link>
                  </Button>
                </div>
              )}
            </div>
          );
        }
        if (it.type === "checkpoint") {
          return (
            <div key={k} className="flex w-full flex-col items-center gap-2" style={{ transform: `translateX(${x}px)` }}>
              <div className="grid size-16 place-items-center rounded-2xl border-b-[6px] border-sky-700 bg-sky-500 text-white shadow-md">
                <FlagIcon className="size-7 fill-current" />
              </div>
              <LaunchForm
                action={startCheckpoint}
                fields={{ courseId, upTo: String(it.upTo) }}
                overlay="Mixing a checkpoint review…"
                className="w-56"
                buttonClass="h-10 border-sky-700 bg-sky-500 text-xs hover:bg-sky-500/90"
              >
                Checkpoint {Math.ceil(it.upTo / 4)}
              </LaunchForm>
            </div>
          );
        }
        return (
          <div key={k} className="mt-2 flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/60 p-5 text-center">
            <div className="grid size-20 place-items-center rounded-full border-b-[6px] border-amber-600 bg-amber-400 text-white shadow-lg">
              <TrophyIcon className="size-10 fill-current" />
            </div>
            <p className="text-lg font-semibold">{courseCode} course test</p>
            <p className="text-sm text-muted-foreground">Timed · 10 questions · 70% to pass · +XP</p>
            <LaunchForm action={startCourseTest} fields={{ courseId }} overlay="Preparing your course test…" className="w-60" buttonClass="border-amber-700 bg-amber-500 hover:bg-amber-500/90">
              <TrophyIcon /> Take the test
            </LaunchForm>
          </div>
        );
      })}
    </div>
  );
}
