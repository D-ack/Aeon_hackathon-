import { requireUser } from "@/lib/auth";
import { ProfileForm } from "@/components/profile-form";
import { Illustration } from "@/components/common";
import { Progress } from "@/components/ui/progress";

export const metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const user = await requireUser({ allowNotOnboarded: true });
  return (
    <main className="min-h-dvh bg-gradient-to-b from-teal-50 via-background to-background px-4 py-8 md:py-14">
      <div className="mx-auto grid max-w-5xl items-center gap-8 lg:grid-cols-2">
        <div className="animate-rise text-center lg:text-left">
          <Illustration name="graduate" className="mx-auto w-56 md:w-72 lg:mx-0 lg:w-96" priority />
          <p className="mt-2 text-sm font-semibold text-primary">Step 1 of 2</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">
            Hi {user.name.split(" ")[0]}, tell us about your school
          </h1>
          <p className="mt-2 text-muted-foreground">AEON tailors your study plan to your institution, department and level.</p>
          <Progress value={50} className="mx-auto mt-5 h-2 max-w-xs lg:mx-0" />
        </div>
        <div className="animate-rise rounded-3xl border bg-card p-6 shadow-xl shadow-teal-900/5 md:p-8">
          <ProfileForm user={user} mode="onboarding" />
        </div>
      </div>
    </main>
  );
}
