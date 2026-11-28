"use client";
import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { CameraIcon, Loader2Icon, ZapIcon } from "lucide-react";
import { snapAndQuiz } from "@/app/actions/practise";
import { DropZone } from "@/components/course-forms";
import { FormMessage, Overlay, SubmitButton } from "@/components/common";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function ReadingOverlay({ preview }: { preview: string | null }) {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <Overlay>
      <div className="animate-rise flex max-w-sm flex-col items-center gap-3 rounded-2xl bg-card p-6 text-center shadow-2xl">
        {preview && (
          <div className="relative overflow-hidden rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="" className="max-h-48 rounded-2xl object-cover" />
            <div className="absolute inset-x-0 h-1/3 animate-[scan_1.6s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-primary/40 to-transparent" />
          </div>
        )}
        <Loader2Icon className="size-7 animate-spin text-primary" />
        <p className="text-lg font-bold">Reading your photo…</p>
        <p className="text-sm text-muted-foreground">AI is reading the board and writing 5 quick questions.</p>
      </div>
    </Overlay>
  );
}

export function SnapForm({ courses }: { courses: { id: string; code: string }[] }) {
  const [state, action] = useActionState(snapAndQuiz, undefined);
  const [courseId, setCourseId] = useState("none");
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return (
    <form action={action} className="space-y-4">
      <ReadingOverlay preview={preview} />
      <input type="hidden" name="courseId" value={courseId === "none" ? "" : courseId} />
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Your photo" className="animate-rise max-h-64 w-full rounded-2xl object-cover ring-1 ring-border" />
      )}
      <DropZone
        name="photo"
        accept="image/*"
        capture="environment"
        icon={CameraIcon}
        hint="Take a photo of the board, a slide or handwritten notes"
        onFile={(f) => setPreview(f ? URL.createObjectURL(f) : null)}
      />
      <div className="space-y-2">
        <Label>Course (optional)</Label>
        <Select value={courseId} onValueChange={setCourseId}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="none">No course</SelectItem>
            {courses.map((c) => <SelectItem key={c.id} value={c.id}>{c.code}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <FormMessage state={state} />
      <SubmitButton size="lg" className="w-full" pendingText="Reading…">
        <ZapIcon /> Snap & Quiz me
      </SubmitButton>
    </form>
  );
}
