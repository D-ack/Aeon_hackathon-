import Link from "next/link";
import { cookies } from "next/headers";
import { LogOutIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { BottomNav, SideNav } from "@/components/nav";
import { Illustration, LowDataToggle } from "@/components/common";
import { InstallButton } from "@/components/pwa";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

function Logo() {
  return (
    <Link href="/home" className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon.svg" alt="" className="size-9 rounded-xl shadow-md shadow-primary/30" />
      <span className="text-xl font-extrabold tracking-tight">AEON</span>
    </Link>
  );
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const lowData = (await cookies()).get("aeon_lowdata")?.value === "1";
  const initials = user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r bg-sidebar p-5 lg:flex">
        <Logo />
        <SideNav />
        <div className="mt-auto space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-teal-50 to-cyan-50 p-4 ring-1 ring-teal-100">
            <Illustration name="graduate" className="mx-auto -mt-2 w-36" />
            <p className="text-sm font-bold">Study on any device</p>
            <p className="mb-3 text-xs text-muted-foreground">Install AEON on your phone or laptop.</p>
            <InstallButton className="w-full" />
          </div>
          <LowDataToggle initial={lowData} className="justify-between px-1" />
          <div className="flex items-center gap-3 rounded-xl p-1">
            <Link href="/profile" className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar className="size-9">
                <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">{initials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user.level}</p>
              </div>
            </Link>
            <form action={logout}>
              <Button variant="ghost" size="icon" aria-label="Log out">
                <LogOutIcon />
              </Button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Mobile header */}
        <header className="pt-safe sticky top-0 z-30 border-b bg-background/85 backdrop-blur-xl lg:hidden">
          <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
            <Logo />
            <div className="flex items-center gap-3">
              <LowDataToggle initial={lowData} />
              <Link href="/profile" aria-label="Profile">
                <Avatar className="size-8">
                  <AvatarFallback className="bg-primary text-[11px] font-bold text-primary-foreground">{initials}</AvatarFallback>
                </Avatar>
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 md:px-6 lg:max-w-6xl lg:px-10 lg:pt-10 lg:pb-12">
          {children}
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
