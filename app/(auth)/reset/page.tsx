"use client";
import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { requestReset } from "@/app/actions/auth";
import { FormMessage, SubmitButton } from "@/components/common";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ResetPage() {
  const [state, action] = useActionState(requestReset, undefined);
  return (
    <form action={action} className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">Reset password</h2>
        <p className="text-sm text-muted-foreground">We&apos;ll email you a link to set a new one.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" placeholder="you@school.edu" required />
      </div>
      <FormMessage state={state} inlineOk />
      <SubmitButton size="lg" className="w-full">Send reset link</SubmitButton>
      <Link href="/login" className="flex items-center justify-center gap-1 text-sm font-semibold text-primary">
        <ArrowLeftIcon className="size-4" /> Back to log in
      </Link>
    </form>
  );
}
