import { Illustration } from "@/components/common";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      {/* Brand panel (desktop) / hero strip (mobile) */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 px-6 pt-10 pb-24 text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-80 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="relative flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon.svg" alt="" className="size-10 rounded-xl ring-2 ring-white/30" />
          <span className="text-2xl font-extrabold tracking-tight">AEON</span>
        </div>
        <div className="relative mt-6 lg:mt-0">
          <h1 className="max-w-md text-3xl font-extrabold leading-tight tracking-tight lg:text-5xl">
            Study smarter, the whole semester.
          </h1>
          <p className="mt-3 max-w-md text-white/80 lg:text-lg">
            Upload your notes, set your exam dates, and AEON plans, quizzes and coaches you every day.
          </p>
        </div>
        <div className="relative mx-auto mt-6 hidden w-full max-w-md rounded-[2rem] bg-white/95 p-4 shadow-2xl lg:block">
          <Illustration name="hero-study" alt="Student studying with AEON" className="w-full" priority />
        </div>
        <p className="relative hidden text-sm text-white/60 lg:block">Built for students across Africa 🌍</p>
      </section>

      <section className="relative -mt-16 flex items-start justify-center px-4 pb-10 lg:mt-0 lg:items-center lg:px-12">
        <div className="animate-rise w-full max-w-md rounded-3xl border bg-card p-6 shadow-xl shadow-teal-900/5 md:p-8 lg:border-0 lg:shadow-none">
          {children}
        </div>
      </section>
    </main>
  );
}
