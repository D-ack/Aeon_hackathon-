import { FlameIcon, TrophyIcon, ZapIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getBadges, getStats } from "@/lib/gamify";
import { ProfileForm } from "@/components/profile-form";
import { PageHeader } from "@/components/common";
import { Card, CardContent, CardHeader, CardTitle, CardAction } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const [stats, badges] = await Promise.all([getStats(user.id), getBadges(user.id)]);
  const initials = user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const earned = badges.filter((b) => b.earned).length;
  return (
    <div className="stagger mx-auto max-w-3xl space-y-6">
      <PageHeader title="Profile" description="Your achievements and school details." />
      <Card className="rounded-2xl">
        <CardContent className="flex flex-wrap items-center gap-4">
          <Avatar className="size-16">
            <AvatarFallback className="bg-primary text-xl font-bold text-primary-foreground">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-xl font-semibold">{user.name}</p>
            <p className="truncate text-sm text-muted-foreground">{user.department} · {user.level} · {user.institution}</p>
          </div>
          <div className="grid w-full grid-cols-3 gap-2 sm:w-auto">
            {[
              { icon: <FlameIcon className="size-4 text-orange-500" />, v: stats.streak, l: "Streak" },
              { icon: <ZapIcon className="size-4 text-amber-500" />, v: stats.totalXp, l: "Total XP" },
              { icon: <TrophyIcon className="size-4 text-primary" />, v: `Lv ${stats.level}`, l: "Level" },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl border px-3 py-2 text-center">
                <p className="flex items-center justify-center gap-1 text-lg font-semibold tabular-nums">{s.icon}{s.v}</p>
                <p className="text-[11px] font-semibold text-muted-foreground">{s.l}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="font-bold">Achievements</CardTitle>
          <CardAction><Badge variant="secondary">{earned}/{badges.length}</Badge></CardAction>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {badges.map((b) => (
            <div
              key={b.id}
              title={b.desc}
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl border-2 border-b-4 p-3 text-center transition-transform hover:-translate-y-0.5",
                b.earned ? "border-amber-300 bg-amber-50" : "border-border bg-muted/40 opacity-60 grayscale"
              )}
            >
              <span className="text-3xl">{b.emoji}</span>
              <p className="text-sm font-semibold leading-tight">{b.name}</p>
              <p className="text-[11px] leading-tight text-muted-foreground">{b.desc}</p>
              {b.earned && <span className="text-[10px] font-bold uppercase text-amber-700">Earned</span>}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="rounded-2xl">
        <CardHeader><CardTitle className="font-bold">School details</CardTitle></CardHeader>
        <CardContent>
          {/* key remounts the form with fresh values after a save (React resets forms post-action) */}
          <ProfileForm
            key={[user.name, user.institution, user.faculty, user.department, user.level, user.session].join("|")}
            user={user}
            mode="edit"
          />
        </CardContent>
      </Card>
    </div>
  );
}
