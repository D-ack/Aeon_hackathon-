"use client";
import Link from "next/link";
import { useActionState } from "react";
import { SparklesIcon } from "lucide-react";
import { login } from "@/app/actions/auth";
import { FormMessage, SubmitButton } from "@/components/common";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">Welcome back 👋</h2>
        <p className="text-sm text-muted-foreground">Log in to continue your study streak.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" placeholder="you@school.edu" required autoComplete="email" />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link href="/reset" className="text-xs font-semibold text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <Input id="password" name="password" type="password" required autoComplete="current-password" />
      </div>
      <FormMessage state={state} />
      <SubmitButton size="lg" className="w-full" pendingText="Logging in…">
        Log in
      </SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        New to AEON?{" "}
        <Link href="/signup" className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
      <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 ring-1 ring-amber-200">
        <SparklesIcon className="mt-0.5 size-4 shrink-0 text-amber-500" />
        <span>
          Demo account: <b>demo@aeon.app</b> / <b>demo1234</b>
        </span>
      </div>
    </form>
  );
}
