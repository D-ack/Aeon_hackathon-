import Link from "next/link";
import { ArrowRightIcon, CalendarOffIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AddCourseForm, CalendarUploadForm } from "@/components/course-forms";
import { Illustration, PageHeader } from "@/components/common";
import { countdownTone, daysUntil, fmtDate } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata = { title: "Courses" };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireUser();
  const { welcome } = await searchParams;
  const courses = await db.course.findMany({
    where: { userId: user.id },
    include: { _count: { select: { topics: true, documents: true } } },
    orderBy: { code: "asc" },
  });

  return (
    <div className="stagger space-y-6">
      {welcome && (
        <div className="flex items-center gap-4 rounded-3xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <span className="text-3xl">🎉</span>
          <div>
            <p className="font-bold text-amber-900">Step 2 of 2 — add your courses</p>
            <p className="text-sm text-amber-800">Add each course, upload your notes, and set the exam date.</p>
          </div>
        </div>
      )}
      <PageHeader title="Courses" description="Your semester at a glance. Tap a course to upload notes and manage topics." />

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="overflow-hidden rounded-3xl lg:col-span-3">
          <CardContent className="grid items-center gap-4 md:grid-cols-[1fr_auto]">
            <div className="space-y-3">
              <div>
                <p className="text-lg font-bold">Add a course</p>
                <p className="text-sm text-muted-foreground">Course code and title, exactly as on your registration.</p>
              </div>
              <AddCourseForm />
            </div>
            <Illustration name="empty-books" className="hidden w-48 md:block" />
          </CardContent>
        </Card>

        <Card className="rounded-3xl lg:col-span-2">
          <CardHeader>
            <CardTitle className="font-bold">Exam timetable</CardTitle>
            <CardDescription>Upload it once. AEON reads dates for all your courses.</CardDescription>
          </CardHeader>
          <CardContent>
            {courses.length ? <CalendarUploadForm /> : <p className="text-sm text-muted-foreground">Add a course first.</p>}
          </CardContent>
        </Card>
      </div>

      {courses.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-center">
          <Illustration name="empty-books" className="w-60" />
          <p className="mt-2 text-lg font-bold">No courses yet</p>
          <p className="text-sm text-muted-foreground">Add your first course above to get started.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {courses.map((c) => {
            const d = c.examDate ? daysUntil(c.examDate) : null;
            return (
              <Link key={c.id} href={`/courses/${c.id}`} className="group">
                <Card className="h-full rounded-3xl transition-all group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:ring-primary/30">
                  <CardContent className="flex h-full flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-lg font-extrabold">{c.code}</p>
                        <p className="line-clamp-2 text-sm text-muted-foreground">{c.title}</p>
                      </div>
                      {d !== null && d >= 0 ? (
                        <Badge className={cn("shrink-0 tabular-nums", countdownTone(d))}>{d}d</Badge>
                      ) : (
                        <Badge variant="outline" className="shrink-0"><CalendarOffIcon /> No date</Badge>
                      )}
                    </div>
                    <div className="mt-auto flex items-center justify-between text-xs text-muted-foreground">
                      <span>{c._count.documents} files · {c._count.topics} topics</span>
                      <span className="flex items-center gap-1 font-semibold text-primary">
                        {c.examDate ? fmtDate(c.examDate).split(" ").slice(1, 3).join(" ") : "Open"}
                        <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
