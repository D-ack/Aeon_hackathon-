"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3Icon, BookOpenIcon, CalendarDaysIcon, HomeIcon, LayoutGridIcon, MessageCircleIcon, PencilLineIcon, TargetIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/home", label: "Home", icon: HomeIcon },
  { href: "/courses", label: "Courses", icon: BookOpenIcon },
  { href: "/analytics", label: "Progress", icon: BarChart3Icon },
  { href: "/tutor", label: "Tutor", icon: MessageCircleIcon },
  { href: "/more", label: "More", icon: LayoutGridIcon },
];

function useActive() {
  const path = usePathname();
  return (href: string) =>
    path === href || path.startsWith(href + "/") || (href === "/more" && path.startsWith("/profile"));
}

/** Mobile/tablet bottom tab bar. */
export function BottomNav() {
  const isActive = useActive();
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 backdrop-blur-xl lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "grid h-8 w-14 place-items-center rounded-full transition-all duration-300",
                    active && "bg-primary/12 scale-105"
                  )}
                >
                  <Icon className="size-5" strokeWidth={active ? 2.4 : 1.9} />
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

const INSIGHTS = [
  { href: "/plan", label: "Study plan", icon: CalendarDaysIcon },
  { href: "/weak-topics", label: "Weak topics", icon: TargetIcon },
  { href: "/practise", label: "All quizzes", icon: PencilLineIcon },
];

/** Desktop sidebar links. */
export function SideNav() {
  const isActive = useActive();
  return (
    <nav className="flex flex-col gap-1">
      {[...NAV.slice(0, 4), ...INSIGHTS, NAV[4]].map(({ href, label, icon: Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-all",
              active
                ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
