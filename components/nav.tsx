"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3Icon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChevronsUpDownIcon,
  HomeIcon,
  ListChecksIcon,
  LogOutIcon,
  MenuIcon,
  MessageCircleIcon,
  PlusIcon,
  SquarePenIcon,
  TargetIcon,
  UserIcon,
} from "lucide-react";
import { logout } from "@/app/actions/auth";
import { LowDataToggle } from "@/components/common";
import { InstallButton } from "@/components/pwa";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: typeof HomeIcon };

const MAIN: Item[] = [
  { href: "/home", label: "Home", icon: HomeIcon },
  { href: "/courses", label: "Courses", icon: BookOpenIcon },
  { href: "/practise", label: "Quizzes", icon: ListChecksIcon },
  { href: "/tutor", label: "Tutor", icon: MessageCircleIcon },
];

const INSIGHTS: Item[] = [
  { href: "/plan", label: "Study plan", icon: CalendarDaysIcon },
  { href: "/analytics", label: "Progress", icon: BarChart3Icon },
  { href: "/weak-topics", label: "Weak topics", icon: TargetIcon },
];

/** Bottom tab bar on phones: the five places students go most. */
const TABS: Item[] = [
  { href: "/home", label: "Home", icon: HomeIcon },
  { href: "/courses", label: "Courses", icon: BookOpenIcon },
  { href: "/tutor", label: "Tutor", icon: MessageCircleIcon },
  { href: "/plan", label: "Plan", icon: CalendarDaysIcon },
  { href: "/analytics", label: "Progress", icon: BarChart3Icon },
];

const TITLES: [string, string][] = [
  ["/home", "Home"],
  ["/courses", "Courses"],
  ["/practise", "Quizzes"],
  ["/tutor", "Tutor"],
  ["/plan", "Study plan"],
  ["/analytics", "Progress"],
  ["/weak-topics", "Weak topics"],
  ["/profile", "Profile"],
  ["/more", "More"],
];

export type NavUser = { name: string; level: string | null; initials: string };
export type NavCourse = { id: string; code: string; title: string };

function useActive() {
  const path = usePathname();
  return (href: string) => path === href || path.startsWith(href + "/");
}

function Logo() {
  return (
    <Link href="/home" className="flex items-center gap-2 rounded-lg px-2 py-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon.svg" alt="" className="size-7 rounded-lg" />
      <span className="text-[17px] font-semibold tracking-tight">AEON</span>
    </Link>
  );
}

function NavRow({ item, active, onNavigate }: { item: Item; active: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-9 items-center gap-3 rounded-lg px-2.5 text-[15px] transition-colors",
        active
          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
      )}
    >
      <Icon className="size-[18px] shrink-0" strokeWidth={1.75} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="px-2.5 pt-5 pb-1.5 text-xs font-medium text-muted-foreground">{children}</p>;
}

function UserMenu({ user, lowData }: { user: NavUser; lowData: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-sidebar-accent/60">
          <Avatar className="size-8">
            <AvatarFallback className="bg-brand text-xs font-medium text-brand-foreground">{user.initials}</AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user.name}</span>
            {user.level && <span className="block truncate text-xs text-muted-foreground">{user.level}</span>}
          </span>
          <ChevronsUpDownIcon className="size-4 text-muted-foreground" strokeWidth={1.75} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuLabel className="font-normal text-muted-foreground">{user.name}</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserIcon /> Profile & badges
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5" onClick={(e) => e.stopPropagation()}>
          <LowDataToggle initial={lowData} className="justify-between" />
        </div>
        <DropdownMenuSeparator />
        <form action={logout}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOutIcon /> Log out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Everything in the sidebar; shared by the desktop sidebar and the mobile menu sheet. */
function SidebarBody({
  user,
  courses,
  lowData,
  onNavigate,
}: {
  user: NavUser;
  courses: NavCourse[];
  lowData: boolean;
  onNavigate?: () => void;
}) {
  const isActive = useActive();
  return (
    <div className="flex h-full flex-col">
      <div className="px-3 pt-3">
        <Logo />
      </div>
      <div className="px-3 pt-3">
        <Button asChild variant="outline" className="h-9 w-full justify-start gap-2.5 rounded-lg bg-card px-2.5 text-[15px] font-normal shadow-none">
          <Link href="/tutor" onClick={onNavigate}>
            <SquarePenIcon className="size-[18px]" strokeWidth={1.75} /> Ask the tutor
          </Link>
        </Button>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="space-y-0.5 pt-3">
          {MAIN.map((item) => (
            <NavRow key={item.href} item={item} active={isActive(item.href)} onNavigate={onNavigate} />
          ))}
        </div>

        <SectionLabel>Insights</SectionLabel>
        <div className="space-y-0.5">
          {INSIGHTS.map((item) => (
            <NavRow key={item.href} item={item} active={isActive(item.href)} onNavigate={onNavigate} />
          ))}
        </div>

        <SectionLabel>Your courses</SectionLabel>
        <div className="space-y-0.5">
          {courses.map((c) => {
            const href = `/courses/${c.id}`;
            const active = isActive(href);
            return (
              <Link
                key={c.id}
                href={href}
                onClick={onNavigate}
                title={c.title}
                className={cn(
                  "flex h-9 items-center gap-3 rounded-lg px-2.5 text-[15px] transition-colors",
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
                )}
              >
                <span className="w-16 shrink-0 truncate font-medium">{c.code}</span>
                <span className="truncate text-sm text-muted-foreground">{c.title}</span>
              </Link>
            );
          })}
          <Link
            href="/courses"
            onClick={onNavigate}
            className="flex h-9 items-center gap-3 rounded-lg px-2.5 text-[15px] text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
          >
            <PlusIcon className="size-[18px]" strokeWidth={1.75} /> Add a course
          </Link>
        </div>
      </nav>

      <div className="space-y-2 border-t px-3 pt-3 pb-3">
        <InstallButton className="h-9 w-full rounded-lg" />
        <UserMenu user={user} lowData={lowData} />
      </div>
    </div>
  );
}

/** Fixed left sidebar on laptops and desktops. */
export function Sidebar(props: { user: NavUser; courses: NavCourse[]; lowData: boolean }) {
  return (
    <aside className="sticky top-0 hidden h-dvh border-r bg-sidebar text-sidebar-foreground lg:block">
      <SidebarBody {...props} />
    </aside>
  );
}

/** Phone/tablet top bar: menu button (opens the full sidebar), page title, avatar. */
export function MobileHeader(props: { user: NavUser; courses: NavCourse[]; lowData: boolean }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const title = TITLES.find(([p]) => path === p || path.startsWith(p + "/"))?.[1] ?? "AEON";
  return (
    <header className="pt-safe sticky top-0 z-30 border-b bg-background/90 backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-2">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <MenuIcon strokeWidth={1.75} />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[290px] gap-0 bg-sidebar p-0">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SidebarBody {...props} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
        <p className="flex-1 truncate text-[17px] font-semibold tracking-tight">{title}</p>
        <Link href="/profile" aria-label="Profile" className="p-1.5">
          <Avatar className="size-8">
            <AvatarFallback className="bg-brand text-[11px] font-medium text-brand-foreground">{props.user.initials}</AvatarFallback>
          </Avatar>
        </Link>
      </div>
    </header>
  );
}

/** Phone bottom tab bar. */
export function BottomNav() {
  const isActive = useActive();
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-xl lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-15 flex-col items-center justify-center gap-1 text-[11px] transition-colors",
                  active ? "font-medium text-foreground" : "text-muted-foreground"
                )}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-accent")}>
                  <Icon className="size-5" strokeWidth={active ? 2 : 1.75} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
