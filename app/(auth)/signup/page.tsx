"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signup } from "@/app/actions/auth";
import { FormMessage, SubmitButton } from "@/components/common";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SignupPage() {
  const [state, action] = useActionState(signup, undefined);
  return (
    <form action={action} className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">Create your account</h2>
        <p className="text-sm text-muted-foreground">Free for students. Takes 30 seconds.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="name">Full name</Label>
        <Input id="name" name="name" placeholder="Adaeze Okafor" required autoComplete="name" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" placeholder="you@school.edu" required autoComplete="email" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" minLength={6} placeholder="At least 6 characters" required autoComplete="new-password" />
      </div>
      <FormMessage state={state} />
      <SubmitButton size="lg" className="w-full" pendingText="Creating…">
        Sign up
      </SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        Have an account?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
