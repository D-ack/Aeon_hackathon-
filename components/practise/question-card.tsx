"use client";
import { useActionState, useEffect, useState, startTransition } from "react";
import { CheckCircle2Icon, PencilIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { deleteQuestion, updateQuestion } from "@/app/actions/practise";
import { FormMessage, SubmitButton } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Rich } from "@/components/rich-text";
import { cn } from "@/lib/utils";

export type EditableQuestion = {
  id: string;
  topic: string;
  text: string;
  options: string[] | null;
  answer: string;
  keyPoints: string[];
  explanation: string;
};

const LETTERS = ["A", "B", "C", "D"];

export function QuestionCard({ q, index, readOnly }: { q: EditableQuestion; index: number; readOnly?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [state, action] = useActionState(updateQuestion, undefined);
  const [answerIndex, setAnswerIndex] = useState(Number(q.answer) || 0);

  useEffect(() => {
    if (state?.ok) setEditing(false);
  }, [state]);

  if (deleted) return null;

  if (editing) {
    return (
      <Card className="animate-rise rounded-2xl ring-2 ring-primary/40">
        <CardContent>
          <form action={action} className="space-y-4">
            <input type="hidden" name="questionId" value={q.id} />
            <div className="grid gap-3 md:grid-cols-[1fr_200px]">
              <div className="space-y-2">
                <Label>Question</Label>
                <Textarea name="text" defaultValue={q.text} required className="min-h-20" />
              </div>
              <div className="space-y-2">
                <Label>Topic tag</Label>
                <Input name="topic" defaultValue={q.topic} />
              </div>
            </div>
            {q.options ? (
              <div className="space-y-2">
                <Label>Options (tap a letter to mark the correct one)</Label>
                <input type="hidden" name="answerIndex" value={answerIndex} />
                {q.options.map((o, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAnswerIndex(i)}
                      aria-label={`Mark ${LETTERS[i]} correct`}
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold transition-colors",
                        answerIndex === i ? "bg-emerald-500 text-white" : "bg-muted text-muted-foreground"
                      )}
                    >
                      {LETTERS[i]}
                    </button>
                    <Input name={`option${i}`} defaultValue={o} required />
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>Model answer</Label>
                  <Textarea name="answer" defaultValue={q.answer} className="min-h-20" />
                </div>
                <div className="space-y-2">
                  <Label>Key points (one per line)</Label>
                  <Textarea name="keyPoints" defaultValue={q.keyPoints.join("\n")} className="min-h-24" />
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label>Explanation</Label>
              <Textarea name="explanation" defaultValue={q.explanation} className="min-h-16" />
            </div>
            <FormMessage state={state} />
            <div className="flex gap-2">
              <SubmitButton className="flex-1" pendingText="Saving…">Save question</SubmitButton>
              <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="group rounded-2xl transition-shadow hover:shadow-md">
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">{index + 1}</span>
          <div className="min-w-0 flex-1 space-y-1">
            <Badge variant="outline">{q.topic}</Badge>
            <p className="font-semibold leading-relaxed"><Rich>{q.text}</Rich></p>
          </div>
          {!readOnly && (
            <div className="flex shrink-0">
              <Button variant="ghost" size="icon" aria-label="Edit question" onClick={() => setEditing(true)}>
                <PencilIcon />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Delete question"
                className="text-destructive hover:text-destructive"
                onClick={() => {
                  setDeleted(true);
                  const fd = new FormData();
                  fd.set("questionId", q.id);
                  startTransition(async () => {
                    await deleteQuestion(fd);
                    toast.success("Question deleted");
                  });
                }}
              >
                <Trash2Icon />
              </Button>
            </div>
          )}
        </div>
        {q.options ? (
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {q.options.map((o, i) => (
              <li
                key={i}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-3 py-2 text-sm",
                  String(i) === q.answer ? "bg-emerald-50 font-semibold text-emerald-800 ring-1 ring-emerald-200" : "bg-muted/50 text-muted-foreground"
                )}
              >
                <span className="font-bold">{LETTERS[i]}</span> <Rich>{o}</Rich>
                {String(i) === q.answer && <CheckCircle2Icon className="ml-auto size-4 shrink-0" />}
              </li>
            ))}
          </ul>
        ) : (
          <div className="space-y-2 text-sm">
            <p className="rounded-xl bg-emerald-50 p-3 text-emerald-900"><span className="font-semibold">Model answer: </span><Rich>{q.answer}</Rich></p>
            <div className="flex flex-wrap gap-1.5">
              {q.keyPoints.map((k) => (
                <span key={k} className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">{k}</span>
              ))}
            </div>
          </div>
        )}
        {q.explanation && <p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">Why: </span><Rich>{q.explanation}</Rich></p>}
      </CardContent>
    </Card>
  );
}
