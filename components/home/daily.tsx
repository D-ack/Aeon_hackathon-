import Link from "next/link";
import { CheckIcon, FlameIcon, ZapIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function GoalRing({ value, size = 88, children }: { value: number; size?: number; children?: React.ReactNode }) {
  const r = 34, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 80 80" className="size-full -rotate-90" role="img" aria-label={`Daily goal ${Math.round(value)}%`}>
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="9" className="text-muted" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, value) / 100)} className="text-amber-400 transition-[stroke-dashoffset] duration-1000" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function StreakCard({
  streak, activeToday, todayXp, dailyGoal, week, weekXp, weeklyGoal, level, totalXp,
}: {
  streak: number; activeToday: boolean; todayXp: number; dailyGoal: number;
  week: { day: string; label: string; xp: number }[]; weekXp: number; weeklyGoal: number; level: number; totalXp: number;
}) {
  const pct = (todayXp / dailyGoal) * 100;
  return (
    <div className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-[auto_1fr]">
      <div className="flex items-center gap-4">
        <GoalRing value={pct}>
          <div>
            <p className="text-xl font-semibold tabular-nums leading-none">{todayXp}</p>
            <p className="text-[10px] font-bold text-muted-foreground">/{dailyGoal} XP</p>
          </div>
        </GoalRing>
        <div>
          <p className={cn("flex items-center gap-1.5 text-3xl font-semibold tabular-nums", activeToday ? "text-orange-500" : "text-muted-foreground")}>
            <FlameIcon className={cn("size-8", activeToday ? "fill-orange-400 text-orange-500" : "")} /> {streak}
          </p>
          <p className="text-sm font-bold">day streak</p>
          <p className="text-xs text-muted-foreground">{activeToday ? "You studied today 🔥" : streak ? "Study today to keep it!" : "Start your streak today"}</p>
        </div>
      </div>
      <div className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-bold">This week</span>
          <span className="font-semibold text-muted-foreground tabular-nums">{weekXp}/{weeklyGoal} XP</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {week.map((d, i) => (
            <div key={d.day} className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "grid size-9 place-items-center rounded-full text-xs font-semibold",
                  d.xp >= dailyGoal ? "bg-amber-400 text-white" : d.xp > 0 ? "bg-orange-100 text-orange-600" : "bg-muted text-muted-foreground",
                  i === 6 && "ring-2 ring-primary ring-offset-2 ring-offset-card"
                )}
                title={`${d.day}: ${d.xp} XP`}
              >
                {d.xp >= dailyGoal ? <CheckIcon className="size-4" strokeWidth={3} /> : d.xp > 0 ? <FlameIcon className="size-4" /> : ""}
              </div>
              <span className="text-[10px] font-bold text-muted-foreground">{d.label}</span>
            </div>
          ))}
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ZapIcon className="size-3.5 text-amber-500" /> Level {level} · {totalXp} XP total
        </p>
      </div>
    </div>
  );
}

export function TaskList({ tasks }: { tasks: { label: string; sub: string; done: boolean; href?: string; action?: React.ReactNode }[] }) {
  return (
    <ul className="space-y-2">
      {tasks.map((t) => (
        <li key={t.label} className={cn("flex items-center gap-3 rounded-2xl border p-3 transition-colors", t.done && "border-emerald-200 bg-emerald-50/70")}>
          <span
            role="checkbox"
            aria-checked={t.done}
            aria-label={t.label}
            className={cn("grid size-7 shrink-0 place-items-center rounded-lg border-2", t.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-border")}
          >
            {t.done && <CheckIcon className="size-4" strokeWidth={3} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className={cn("text-sm font-semibold", t.done && "text-muted-foreground line-through")}>{t.label}</p>
            <p className="truncate text-xs text-muted-foreground">{t.sub}</p>
          </div>
          {!t.done && (t.action ?? (t.href && <Link href={t.href} className="text-sm font-bold text-primary">Go</Link>))}
        </li>
      ))}
    </ul>
  );
}
