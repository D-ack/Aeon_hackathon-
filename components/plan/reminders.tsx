"use client";
import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import { BellIcon, BellRingIcon, CheckIcon, PencilIcon, RepeatIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { completeReminder, deleteReminder, saveReminder } from "@/app/actions/plan";
import { FormMessage, SubmitButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type ReminderView = { id: string; title: string; type: string; dueAt: string; recurring: string; done: boolean; courseId: string | null };

const TYPE_STYLE: Record<string, { emoji: string; cls: string }> = {
  study: { emoji: "📖", cls: "bg-stone-100 text-stone-800" },
  exam: { emoji: "📝", cls: "bg-rose-100 text-rose-700" },
  assignment: { emoji: "📌", cls: "bg-amber-100 text-amber-800" },
  reading: { emoji: "📚", cls: "bg-sky-100 text-sky-800" },
};

function fmt(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
const pad = (n: number) => String(n).padStart(2, "0");
const toDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function SelectField({ name, value, onChange, options, label }: { name: string; value: string; onChange: (v: string) => void; options: [string, string][]; label: string }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <input type="hidden" name={name} value={value} />
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent position="popper">
          {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

export function ReminderManager({ reminders, courses }: { reminders: ReminderView[]; courses: { id: string; code: string }[] }) {
  const [state, action] = useActionState(saveReminder, undefined);
  const [editing, setEditing] = useState<ReminderView | null>(null);
  const [type, setType] = useState("study");
  const [recurring, setRecurring] = useState("none");
  const [courseId, setCourseId] = useState("none");
  const formRef = useRef<HTMLFormElement>(null);
  const tomorrow = new Date(Date.now() + 864e5);
  tomorrow.setHours(9, 0, 0, 0);

  useEffect(() => {
    if (state?.ok) {
      setEditing(null);
      formRef.current?.reset();
    }
  }, [state]);

  const startEdit = (r: ReminderView) => {
    setEditing(r);
    setType(r.type);
    setRecurring(r.recurring);
    setCourseId(r.courseId ?? "none");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const upcoming = reminders.filter((r) => !r.done);
  const done = reminders.filter((r) => r.done);
  const d = editing ? new Date(editing.dueAt) : tomorrow;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-2">
        {upcoming.length === 0 && <p className="rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">No reminders yet. Add one for your next class, assignment or exam.</p>}
        {[...upcoming, ...done].map((r) => {
          const t = TYPE_STYLE[r.type] ?? TYPE_STYLE.study;
          const overdue = !r.done && new Date(r.dueAt).getTime() < Date.now();
          return (
            <div key={r.id} className={cn("flex items-center gap-3 rounded-2xl border p-3", r.done && "opacity-60", overdue && "border-rose-200 bg-rose-50/50")}>
              <form
                action={(fd) => startTransition(async () => { await completeReminder(fd); toast.success(r.recurring !== "none" ? "Done — next one scheduled" : r.done ? "Marked not done" : "Reminder completed ✓"); })}
              >
                <input type="hidden" name="id" value={r.id} />
                <button aria-label={r.done ? "Mark not done" : "Complete"} className={cn("grid size-8 place-items-center rounded-lg border-2", r.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-border hover:border-primary")}>
                  {r.done && <CheckIcon className="size-4" strokeWidth={3} />}
                </button>
              </form>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl text-lg", t.cls)}>{t.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className={cn("truncate text-sm font-semibold", r.done && "line-through")}>{r.title}</p>
                <p className={cn("flex items-center gap-1 text-xs", overdue ? "font-semibold text-rose-600" : "text-muted-foreground")}>
                  {fmt(r.dueAt)}
                  {r.recurring !== "none" && <><RepeatIcon className="ml-1 size-3" /> {r.recurring}</>}
                  {r.courseId && <> · {courses.find((c) => c.id === r.courseId)?.code}</>}
                </p>
              </div>
              <Button variant="ghost" size="icon-sm" aria-label="Edit reminder" onClick={() => startEdit(r)}><PencilIcon /></Button>
              <form action={(fd) => startTransition(async () => { await deleteReminder(fd); toast.success("Reminder deleted"); })}>
                <input type="hidden" name="id" value={r.id} />
                <Button variant="ghost" size="icon-sm" aria-label="Delete reminder" className="text-destructive hover:text-destructive"><Trash2Icon /></Button>
              </form>
            </div>
          );
        })}
      </div>

      <form ref={formRef} key={editing?.id ?? "new"} action={action} className="h-fit space-y-3 rounded-2xl border bg-muted/30 p-4">
        <p className="font-bold">{editing ? "Edit reminder" : "New reminder"}</p>
        {editing && <input type="hidden" name="id" value={editing.id} />}
        <div className="space-y-2">
          <Label htmlFor="r-title">Title</Label>
          <Input id="r-title" name="title" placeholder="e.g. Submit CSC 201 assignment" defaultValue={editing?.title} required />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-2"><Label htmlFor="r-date">Date</Label><Input id="r-date" type="date" name="date" defaultValue={toDate(d)} required /></div>
          <div className="space-y-2"><Label htmlFor="r-time">Time</Label><Input id="r-time" type="time" name="time" defaultValue={toTime(d)} /></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <SelectField name="type" label="Type" value={type} onChange={setType} options={[["study", "📖 Study"], ["exam", "📝 Exam"], ["assignment", "📌 Assignment"], ["reading", "📚 Reading"]]} />
          <SelectField name="recurring" label="Repeat" value={recurring} onChange={setRecurring} options={[["none", "Once"], ["daily", "Daily"], ["weekly", "Weekly"]]} />
        </div>
        <SelectField name="courseSel" label="Course" value={courseId} onChange={setCourseId} options={[["none", "No course"], ...courses.map((c) => [c.id, c.code] as [string, string])]} />
        <input type="hidden" name="courseId" value={courseId === "none" ? "" : courseId} />
        <FormMessage state={state} />
        <div className="flex gap-2">
          <SubmitButton className="flex-1" pendingText="Saving…"><BellIcon /> {editing ? "Save" : "Add reminder"}</SubmitButton>
          {editing && <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>}
        </div>
      </form>
    </div>
  );
}

/** Fires browser notifications for reminders due while the app is open (any platform with Notification API). */
export function ReminderNotifier({ reminders }: { reminders: { id: string; title: string; dueAt: string }[] }) {
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  useEffect(() => {
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);
  useEffect(() => {
    const timers = reminders.map((r) => {
      const ms = new Date(r.dueAt).getTime() - Date.now();
      if (ms < 0 || ms > 24 * 3600e3) return null;
      return setTimeout(() => {
        toast(`⏰ ${r.title}`, { description: "Reminder from AEON", duration: 10000 });
        try {
          if (Notification.permission === "granted") {
            navigator.serviceWorker?.ready
              .then((reg) => reg.showNotification("AEON reminder", { body: r.title, icon: "/icons/icon-192.png", tag: r.id }))
              .catch(() => new Notification("AEON reminder", { body: r.title, icon: "/icons/icon-192.png" }));
            if (!navigator.serviceWorker?.controller) new Notification("AEON reminder", { body: r.title, icon: "/icons/icon-192.png" });
          }
        } catch {}
      }, ms);
    });
    return () => timers.forEach((t) => t && clearTimeout(t));
  }, [reminders]);

  if (perm === "granted" || perm === "unsupported") return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={async () => {
        const p = await Notification.requestPermission();
        setPerm(p);
        if (p === "granted") {
          toast.success("Notifications on");
          new Notification("AEON", { body: "You'll get reminders here 🔔", icon: "/icons/icon-192.png" });
        }
      }}
    >
      <BellRingIcon /> Enable notifications
    </Button>
  );
}

export function TypeBadge({ type }: { type: string }) {
  const t = TYPE_STYLE[type] ?? TYPE_STYLE.study;
  return <Badge className={t.cls}>{t.emoji} {type}</Badge>;
}
