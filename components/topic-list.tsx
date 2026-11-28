"use client";
import { useOptimistic, useRef, useState, startTransition } from "react";
import { ChevronDownIcon, ChevronUpIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { addTopic, deleteTopic, moveTopic, renameTopic } from "@/app/actions/courses";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type T = { id: string; title: string; week: number | null; summary: string | null };

function fd(entries: Record<string, string>) {
  const f = new FormData();
  Object.entries(entries).forEach(([k, v]) => f.set(k, v));
  return f;
}

export function TopicList({ courseId, topics }: { courseId: string; topics: T[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const addRef = useRef<HTMLFormElement>(null);
  // optimistic list so reorder/delete feel instant
  const [list, update] = useOptimistic(
    topics,
    (cur, op: { type: "del" | "up" | "down"; id: string }) => {
      const next = [...cur];
      const i = next.findIndex((t) => t.id === op.id);
      if (i < 0) return cur;
      if (op.type === "del") next.splice(i, 1);
      else {
        const j = op.type === "up" ? i - 1 : i + 1;
        if (j < 0 || j >= next.length) return cur;
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    }
  );

  const run = (op: { type: "del" | "up" | "down"; id: string }, title?: string) =>
    startTransition(async () => {
      update(op);
      if (op.type === "del") {
        await deleteTopic(fd({ topicId: op.id }));
        toast.success(`Deleted “${title}”`);
      } else await moveTopic(fd({ topicId: op.id, dir: op.type }));
    });

  return (
    <div className="space-y-2">
      {list.length === 0 && (
        <p className="py-6 text-center text-sm text-muted-foreground">No topics yet. Upload notes and AEON will find them.</p>
      )}
      <ol className="space-y-2">
        {list.map((t, i) => (
          <li
            key={t.id}
            className="group rounded-2xl border bg-card p-3 transition-all hover:border-primary/30 hover:shadow-sm"
          >
            {editing === t.id ? (
              <form
                action={async (f) => {
                  await renameTopic(f);
                  setEditing(null);
                  toast.success("Topic updated");
                }}
                className="space-y-2"
              >
                <input type="hidden" name="topicId" value={t.id} />
                <Input name="title" defaultValue={t.title} autoFocus required aria-label="Topic title" />
                <div className="flex gap-2">
                  <Input name="week" type="number" min={1} max={20} defaultValue={t.week ?? ""} placeholder="Week" className="w-24" aria-label="Week" />
                  <Button type="submit" className="flex-1">Save</Button>
                  <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                </div>
              </form>
            ) : (
              <div className="flex items-start gap-3">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
                  {i + 1}
                </span>
                <button type="button" onClick={() => setEditing(t.id)} className="min-w-0 flex-1 text-left" title="Tap to rename">
                  <p className="font-semibold leading-snug">{t.title}</p>
                  {t.summary && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{t.summary}</p>}
                  {t.week && <Badge variant="secondary" className="mt-1.5">Week {t.week}</Badge>}
                </button>
                <div className="flex shrink-0 items-center opacity-100 transition-opacity md:opacity-60 md:group-hover:opacity-100">
                  <Button variant="ghost" size="icon-sm" aria-label="Rename" onClick={() => setEditing(t.id)} className="hidden md:inline-flex">
                    <PencilIcon />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Move up" disabled={i === 0} onClick={() => run({ type: "up", id: t.id })}>
                    <ChevronUpIcon />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Move down" disabled={i === list.length - 1} onClick={() => run({ type: "down", id: t.id })}>
                    <ChevronDownIcon />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Delete topic" className="text-destructive hover:text-destructive" onClick={() => run({ type: "del", id: t.id }, t.title)}>
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      <form
        ref={addRef}
        action={async (f) => {
          await addTopic(f);
          addRef.current?.reset();
          toast.success("Topic added");
        }}
        className="flex gap-2 pt-1"
      >
        <input type="hidden" name="courseId" value={courseId} />
        <Input name="title" placeholder="Add a topic" required aria-label="New topic" />
        <Button type="submit" variant="secondary">
          <PlusIcon /> Add
        </Button>
      </form>
    </div>
  );
}
