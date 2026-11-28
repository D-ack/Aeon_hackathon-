"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { CalendarClockIcon, FileUpIcon, PlusIcon, SparklesIcon, Trash2Icon, UploadCloudIcon } from "lucide-react";
import {
  addCourse, deleteCourse, regenerateTopics, setExamDate, updateCourse, uploadCalendar, uploadDocument,
} from "@/app/actions/courses";
import { FormMessage, SubmitButton } from "@/components/common";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export function AddCourseForm() {
  const [state, action] = useActionState(addCourse, undefined);
  return (
    <form action={action} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
        <div className="space-y-2">
          <Label htmlFor="code">Code</Label>
          <Input id="code" name="code" className="uppercase" placeholder="CSC 201" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="title">Course title</Label>
          <Input id="title" name="title" placeholder="Introduction to Data Structures" required />
        </div>
      </div>
      <FormMessage state={state} />
      <SubmitButton className="w-full sm:w-auto" pendingText="Adding…">
        <PlusIcon /> Add course
      </SubmitButton>
    </form>
  );
}

export function EditCourseForm({ id, code, title }: { id: string; code: string; title: string }) {
  const [state, action] = useActionState(updateCourse, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="courseId" value={id} />
      <div className="grid grid-cols-[7rem_1fr] gap-2">
        <Input name="code" aria-label="Course code" className="uppercase" defaultValue={code} required />
        <Input name="title" aria-label="Course title" defaultValue={title} required />
      </div>
      <FormMessage state={state} />
      <SubmitButton variant="secondary" className="w-full" pendingText="Saving…">
        Save changes
      </SubmitButton>
    </form>
  );
}

export function DeleteCourseButton({ id, code }: { id: string; code: string }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" className="w-full">
          <Trash2Icon /> Remove course
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {code}?</AlertDialogTitle>
          <AlertDialogDescription>Its uploaded notes and topics will be deleted too.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <form action={deleteCourse}>
            <input type="hidden" name="courseId" value={id} />
            <AlertDialogAction type="submit" className="w-full bg-destructive text-white hover:bg-destructive/90">
              Remove
            </AlertDialogAction>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ExamDateForm({ id, date, time, venue }: { id: string; date: string; time: string; venue: string }) {
  const [state, action] = useActionState(setExamDate, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="courseId" value={id} />
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="date">Date</Label>
          <Input id="date" type="date" name="date" defaultValue={date} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="time">Time</Label>
          <Input id="time" type="time" name="time" defaultValue={time} />
        </div>
      </div>
      <Input name="venue" placeholder="Venue (optional)" aria-label="Venue" defaultValue={venue} />
      <FormMessage state={state} />
      <SubmitButton className="w-full" pendingText="Saving…">
        <CalendarClockIcon /> Save exam date
      </SubmitButton>
    </form>
  );
}

/** Styled drop zone around a native file input (works with forms + server actions). */
export function DropZone({
  name,
  accept,
  multiple,
  hint,
  icon: Icon = UploadCloudIcon,
  capture,
  onFile,
}: {
  name: string;
  accept: string;
  multiple?: boolean;
  hint: string;
  icon?: typeof UploadCloudIcon;
  capture?: "environment" | "user";
  onFile?: (f: File | null) => void;
}) {
  const [files, setFiles] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  return (
    <label
      onDragOver={() => setDrag(true)}
      onDragLeave={() => setDrag(false)}
      onDrop={() => setDrag(false)}
      className={cn(
        "relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/30 bg-primary/5 px-4 py-6 text-center transition-all hover:border-primary/60 hover:bg-primary/10",
        drag && "scale-[1.01] border-primary bg-primary/15"
      )}
    >
      <span className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30">
        <Icon className="size-5" />
      </span>
      {files.length ? (
        <span className="text-sm font-semibold">{files.join(", ")}</span>
      ) : (
        <>
          <span className="text-sm font-semibold">Tap to choose or drop files</span>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </>
      )}
      <input
        type="file"
        name={name}
        accept={accept}
        multiple={multiple}
        required
        capture={capture}
        className="absolute inset-0 cursor-pointer opacity-0"
        onChange={(e) => {
          setFiles(Array.from(e.target.files ?? []).map((f) => f.name));
          onFile?.(e.target.files?.[0] ?? null);
        }}
      />
    </label>
  );
}

export function UploadDocsForm({ id }: { id: string }) {
  const [state, action] = useActionState(uploadDocument, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState("notes");
  const [key, setKey] = useState(0);
  useEffect(() => {
    if (state?.ok) {
      ref.current?.reset();
      setKey((k) => k + 1);
    }
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="courseId" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <Tabs value={kind} onValueChange={setKind}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="notes">Lecture notes</TabsTrigger>
          <TabsTrigger value="scheme">Scheme of work</TabsTrigger>
        </TabsList>
      </Tabs>
      <DropZone key={key} name="files" accept=".pdf,.docx,.txt,.md" multiple hint="PDF, Word (.docx) or text · up to 15 MB" icon={FileUpIcon} />
      <FormMessage state={state} />
      <SubmitButton className="w-full" pendingText="Reading & finding topics…">
        <SparklesIcon /> Upload & extract topics
      </SubmitButton>
    </form>
  );
}

export function CalendarUploadForm() {
  const [state, action] = useActionState(uploadCalendar, undefined);
  return (
    <form action={action} className="space-y-3">
      <DropZone name="file" accept=".pdf,.docx,.txt,image/*" hint="Timetable PDF, Word, text or a photo" />
      <FormMessage state={state} />
      <SubmitButton variant="secondary" className="w-full" pendingText="Reading dates…">
        <SparklesIcon /> Read exam dates with AI
      </SubmitButton>
    </form>
  );
}

export function RegenerateTopicsButton({ id }: { id: string }) {
  const [state, action] = useActionState(regenerateTopics, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="courseId" value={id} />
      <SubmitButton variant="secondary" className="w-full" pendingText="Regenerating…">
        <SparklesIcon /> Regenerate topics with AI
      </SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
