"use client";
import { useActionState, useOptimistic, startTransition } from "react";
import { useFormStatus } from "react-dom";
import { CheckCircle2Icon, CircleIcon, ExternalLinkIcon, PlayCircleIcon, SearchIcon, TargetIcon } from "lucide-react";
import { practiseWeak, toggleVideo } from "@/app/actions/insights";
import { FormMessage, Illustration, Overlay, SubmitButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function BuildingOverlay() {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <Overlay>
      <div className="animate-rise flex max-w-sm flex-col items-center gap-2 rounded-2xl bg-card p-8 text-center shadow-2xl">
        <Illustration name="practise" className="w-44 animate-float" />
        <p className="text-lg font-bold">Targeting your weak spots…</p>
        <p className="text-sm text-muted-foreground">AEON is writing fresh questions on the topics you missed most.</p>
      </div>
    </Overlay>
  );
}

export function PractiseWeakButton({
  topic, courseKey, label = "Practise weak topics", size = "lg", variant, className,
}: {
  topic?: string; courseKey?: string; label?: string;
  size?: "lg" | "sm" | "default"; variant?: "default" | "secondary"; className?: string;
}) {
  const [state, action] = useActionState(practiseWeak, undefined);
  return (
    <form action={action} className={cn("space-y-2", className)}>
      <BuildingOverlay />
      {topic && <input type="hidden" name="topic" value={topic} />}
      {courseKey && <input type="hidden" name="courseKey" value={courseKey} />}
      <SubmitButton size={size} variant={variant} className="w-full" pendingText="Building…">
        <TargetIcon /> {label}
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export type VideoView = {
  id: string; title: string; channel: string; description: string; url: string; thumbnail: string | null; done: boolean;
};

export function VideoCard({ v, topic }: { v: VideoView; topic: string }) {
  const [done, setDone] = useOptimistic(v.done);
  const isSearch = v.id.startsWith("search:");
  return (
    <div className={cn("group flex gap-3 rounded-2xl border p-2.5 transition-all hover:border-primary/30 hover:shadow-sm", done && "bg-emerald-50/60")}>
      <a href={v.url} target="_blank" rel="noreferrer" className="relative shrink-0" aria-label={`Watch ${v.title}`}>
        {v.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v.thumbnail} alt="" loading="lazy" className="heavy aspect-video w-32 rounded-xl bg-muted object-cover sm:w-40" />
        ) : null}
        <span className={cn("grid aspect-video w-32 place-items-center rounded-xl bg-gradient-to-br from-stone-500 to-stone-700 text-white sm:w-40", v.thumbnail && "low-data-only")}>
          {isSearch ? <SearchIcon className="size-6" /> : <PlayCircleIcon className="size-7" />}
        </span>
        {v.thumbnail && (
          <span className="heavy absolute inset-0 grid place-items-center rounded-xl bg-black/0 text-white opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100">
            <PlayCircleIcon className="size-8" />
          </span>
        )}
      </a>
      <div className="flex min-w-0 flex-1 flex-col">
        <a href={v.url} target="_blank" rel="noreferrer" className="line-clamp-2 text-sm font-semibold leading-snug hover:text-primary">
          {v.title} <ExternalLinkIcon className="inline size-3 opacity-50" />
        </a>
        <p className="truncate text-xs text-muted-foreground">{v.channel}</p>
        <p className="mt-0.5 line-clamp-2 hidden text-xs text-muted-foreground sm:block">{v.description}</p>
        {!isSearch && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn("mt-auto -ml-2 w-fit", done ? "text-emerald-700" : "text-muted-foreground")}
            onClick={() =>
              startTransition(async () => {
                setDone(!done);
                await toggleVideo(v.id, topic, !done);
              })
            }
          >
            {done ? <CheckCircle2Icon /> : <CircleIcon />} {done ? "Completed" : "Mark completed"}
          </Button>
        )}
      </div>
    </div>
  );
}
