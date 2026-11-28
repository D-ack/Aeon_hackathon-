import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { SnapForm } from "@/components/practise/snap-form";
import { Illustration, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "Snap & Quiz" };

export default async function SnapPage() {
  const user = await requireUser();
  const courses = await db.course.findMany({ where: { userId: user.id }, orderBy: { code: "asc" }, select: { id: true, code: true } });
  return (
    <div className="stagger mx-auto max-w-4xl space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/practise"><ArrowLeftIcon /> Practise</Link>
      </Button>
      <PageHeader title="Snap & Quiz 📸" description="Photo of the board → 5 quick questions → instant 5-minute quiz." />
      <div className="grid gap-4 md:grid-cols-5">
        <Card className="rounded-2xl md:col-span-3">
          <CardContent>
            <SnapForm courses={courses} />
          </CardContent>
        </Card>
        <Card className="hidden rounded-2xl bg-gradient-to-b from-stone-50 to-card md:col-span-2 md:block">
          <CardContent className="space-y-3">
            <Illustration name="upload" className="mx-auto w-52" />
            <p className="font-bold">Tips for a good snap</p>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li>• Fill the frame with the board or page</li>
              <li>• Good light, no glare</li>
              <li>• Handwriting works too</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
