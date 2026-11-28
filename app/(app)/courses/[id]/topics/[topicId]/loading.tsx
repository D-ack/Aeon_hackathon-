import { Loader2Icon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Skeleton className="h-8 w-24 rounded-lg" />
      <div className="space-y-3">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-10 w-3/4 rounded-xl" />
      </div>
      <div className="space-y-4 rounded-2xl border bg-card p-6 md:p-8">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2Icon className="size-4 animate-spin" /> Writing your lesson from your notes…
        </p>
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-4 rounded" style={{ width: `${70 + ((i * 37) % 30)}%` }} />
        ))}
      </div>
    </div>
  );
}
