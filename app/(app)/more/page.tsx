import Link from "next/link";
import {
  BarChart3Icon, BellIcon, CalendarDaysIcon, ChevronRightIcon, LogOutIcon, MedalIcon, TargetIcon, UserIcon,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { PageHeader } from "@/components/common";
import { InstallButton } from "@/components/pwa";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "More" };

const LINKS = [
  { label: "Study plan, reminders & calendar", icon: CalendarDaysIcon, href: "/plan" },
  { label: "Weak topics & videos", icon: TargetIcon, href: "/weak-topics" },
  { label: "Analytics", icon: BarChart3Icon, href: "/analytics" },
  { label: "All quizzes & Snap & Quiz", icon: MedalIcon, href: "/practise" },
  { label: "Badges & profile", icon: MedalIcon, href: "/profile" },
];

const SOON: { label: string; icon: typeof BellIcon; phase: number }[] = [];

export default async function MorePage() {
  const user = await requireUser();
  const initials = user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="stagger mx-auto max-w-2xl space-y-5">
      <PageHeader title="More" />
      <Link href="/profile">
        <Card className="rounded-3xl transition-shadow hover:shadow-md">
          <CardContent className="flex items-center gap-4">
            <Avatar className="size-14">
              <AvatarFallback className="bg-primary text-lg font-bold text-primary-foreground">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold">{user.name}</p>
              <p className="truncate text-sm text-muted-foreground">
                {user.department} · {user.level}
              </p>
              <p className="truncate text-xs text-muted-foreground">{user.institution}</p>
            </div>
            <UserIcon className="size-5 text-muted-foreground" />
          </CardContent>
        </Card>
      </Link>
      <Card className="rounded-3xl py-2">
        {LINKS.map(({ label, icon: Icon, href }) => (
          <Link key={label} href={href} className="flex h-14 items-center gap-3 px-4 transition-colors hover:bg-muted">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-4.5" />
            </span>
            <span className="flex-1 font-semibold">{label}</span>
            <ChevronRightIcon className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </Card>
      <Card className="rounded-3xl py-2">
        {SOON.map(({ label, icon: Icon, phase }) => (
          <div key={label} className="flex h-14 items-center gap-3 px-4">
            <span className="grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground">
              <Icon className="size-4.5" />
            </span>
            <span className="flex-1 font-medium text-muted-foreground">{label}</span>
            <Badge variant="outline">Phase {phase}</Badge>
            <ChevronRightIcon className="size-4 text-muted-foreground/50" />
          </div>
        ))}
      </Card>
      <InstallButton className="w-full" />
      <form action={logout}>
        <Button variant="destructive" className="w-full">
          <LogOutIcon /> Log out
        </Button>
      </form>
    </div>
  );
}
