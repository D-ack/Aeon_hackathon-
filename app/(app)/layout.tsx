import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { BottomNav, MobileHeader, Sidebar } from "@/components/nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const lowData = (await cookies()).get("aeon_lowdata")?.value === "1";
  const courses = await db.course.findMany({
    where: { userId: user.id },
    select: { id: true, code: true, title: true },
    orderBy: { code: "asc" },
  });
  const nav = {
    user: {
      name: user.name,
      level: user.level,
      initials: user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase(),
    },
    courses,
    lowData,
  };

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[272px_1fr]">
      <Sidebar {...nav} />
      <div className="min-w-0">
        <MobileHeader {...nav} />
        <main className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 md:px-6 lg:max-w-5xl lg:px-10 lg:pt-10 lg:pb-14">
          {children}
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
