"use client";
import { useActionState } from "react";
import { Trash2Icon } from "lucide-react";
import { deleteSet, updateSetMeta } from "@/app/actions/practise";
import { FormMessage, SubmitButton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function SetMetaForm({ id, title, timeLimit }: { id: string; title: string; timeLimit: number }) {
  const [state, action] = useActionState(updateSetMeta, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="setId" value={id} />
      <div className="space-y-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" defaultValue={title} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="timeLimit">Time limit (minutes)</Label>
        <Input id="timeLimit" name="timeLimit" type="number" min={1} max={180} defaultValue={timeLimit} />
      </div>
      <FormMessage state={state} />
      <SubmitButton variant="secondary" className="w-full" pendingText="Saving…">Save settings</SubmitButton>
    </form>
  );
}

export function DeleteSetButton({ id }: { id: string }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" className="w-full"><Trash2Icon /> Delete set</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this question set?</AlertDialogTitle>
          <AlertDialogDescription>Its questions and past attempts will be removed.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <form action={deleteSet}>
            <input type="hidden" name="setId" value={id} />
            <AlertDialogAction type="submit" className="w-full bg-destructive text-white hover:bg-destructive/90">Delete</AlertDialogAction>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
