"use client";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { ListChecksIcon, MessageSquareTextIcon, SparklesIcon } from "lucide-react";
import { createSet } from "@/app/actions/practise";
import { FormMessage, Illustration, Overlay, SubmitButton } from "@/components/common";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type C = { id: string; code: string; title: string; hasNotes: boolean; topics: { id: string; title: string }[] };

function Segmented<T extends string | number>({
  value, onChange, options, name,
}: { value: T; onChange: (v: T) => void; options: { value: T; label: string; hint?: string }[]; name: string }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      <input type="hidden" name={name} value={String(value)} />
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-11 rounded-xl border-2 px-2 py-2 text-sm font-semibold transition-all",
            value === o.value ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/40"
          )}
        >
          {o.label}
          {o.hint && <span className="block text-[11px] font-normal opacity-80">{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

function GeneratingOverlay() {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <Overlay>
      <div className="animate-rise flex max-w-sm flex-col items-center gap-2 rounded-3xl bg-card p-8 text-center shadow-2xl">
        <Illustration name="practise" className="w-48 animate-float" />
        <p className="text-lg font-bold">Writing your questions…</p>
        <p className="text-sm text-muted-foreground">AEON is reading your notes and drafting exam-style questions. This takes 10–30 seconds.</p>
        <div className="mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-1/3 animate-[shimmer_1.2s_ease-in-out_infinite] rounded-full bg-primary" />
        </div>
      </div>
    </Overlay>
  );
}

export function BuilderForm({ courses, defaultCourse }: { courses: C[]; defaultCourse?: string }) {
  const [state, action] = useActionState(createSet, undefined);
  const [mode, setMode] = useState<"mcq" | "qa">("mcq");
  const [courseId, setCourseId] = useState(defaultCourse ?? courses.find((c) => c.hasNotes)?.id ?? courses[0]?.id ?? "");
  const [scope, setScope] = useState("all");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [count, setCount] = useState(10);
  const course = courses.find((c) => c.id === courseId);

  return (
    <form action={action} className="space-y-6">
      <GeneratingOverlay />
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="scope" value={scope} />

      <div className="space-y-2">
        <Label>Question type</Label>
        <div className="grid grid-cols-2 gap-3">
          {([
            { v: "mcq", icon: ListChecksIcon, title: "Multiple choice", sub: "4 options, auto-marked" },
            { v: "qa", icon: MessageSquareTextIcon, title: "Question & answer", sub: "Type answers, AI marks them" },
          ] as const).map(({ v, icon: Icon, title, sub }) => (
            <button
              key={v}
              type="button"
              onClick={() => setMode(v)}
              className={cn(
                "flex flex-col items-start gap-2 rounded-2xl border-2 p-4 text-left transition-all",
                mode === v ? "border-primary bg-primary/10 shadow-md shadow-primary/10" : "border-border hover:border-primary/40"
              )}
            >
              <span className={cn("grid size-10 place-items-center rounded-xl", mode === v ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                <Icon className="size-5" />
              </span>
              <span className="font-bold">{title}</span>
              <span className="text-xs text-muted-foreground">{sub}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>Course</Label>
          <Select value={courseId} onValueChange={(v) => { setCourseId(v); setScope("all"); }}>
            <SelectTrigger><SelectValue placeholder="Choose a course" /></SelectTrigger>
            <SelectContent position="popper">
              {courses.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.code} · {c.title}{c.hasNotes ? "" : " (no notes)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Topic</Label>
          <Select value={scope} onValueChange={setScope}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent position="popper" className="max-h-72">
              <SelectItem value="all">📄 Whole document</SelectItem>
              {course?.topics.map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Difficulty</Label>
        <Segmented
          name="difficulty"
          value={difficulty}
          onChange={setDifficulty}
          options={[
            { value: "easy", label: "Easy", hint: "Recall" },
            { value: "medium", label: "Medium", hint: "Understand" },
            { value: "hard", label: "Hard", hint: "Apply" },
          ]}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
        <div className="space-y-2">
          <Label>Number of questions</Label>
          <Segmented name="count" value={count} onChange={setCount} options={[5, 10, 15, 20].map((n) => ({ value: n, label: String(n) }))} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="timeLimit">Time limit (minutes)</Label>
          <Input
            key={`${count}-${mode}`}
            id="timeLimit"
            name="timeLimit"
            type="number"
            min={1}
            max={120}
            defaultValue={mode === "qa" ? count * 2 : count}
          />
        </div>
      </div>

      {course && !course.hasNotes && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
          {course.code} has no notes yet. Upload notes on the course page first.
        </p>
      )}
      <FormMessage state={state} />
      <SubmitButton size="lg" className="w-full" pendingText="Generating…">
        <SparklesIcon /> Generate {count} questions
      </SubmitButton>
    </form>
  );
}
