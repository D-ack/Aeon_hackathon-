import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { BuilderForm } from "@/components/practise/builder-form";
import { Illustration, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata = { title: "New quiz" };

export default async function NewQuizPage({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const user = await requireUser();
  const { course } = await searchParams;
  const courses = await db.course.findMany({
    where: { userId: user.id },
    orderBy: { code: "asc" },
    include: {
      topics: { orderBy: { order: "asc" }, select: { id: true, title: true } },
      _count: { select: { documents: { where: { status: "extracted" } } } },
    },
  });

  return (
    <div className="stagger space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/practise"><ArrowLeftIcon /> Practise</Link>
      </Button>
      <PageHeader title="Build a quiz" description="AEON writes exam-style questions from your own notes." />
      {courses.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
            <Illustration name="empty-books" className="w-52" />
            <p className="font-bold">Add a course and upload notes first</p>
            <Button asChild><Link href="/courses">Go to Courses</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="rounded-2xl lg:col-span-2">
            <CardContent>
              <BuilderForm
                defaultCourse={course}
                courses={courses.map((c) => ({ id: c.id, code: c.code, title: c.title, hasNotes: c._count.documents > 0, topics: c.topics }))}
              />
            </CardContent>
          </Card>
          <Card className="hidden rounded-2xl bg-gradient-to-b from-stone-50 to-card lg:block">
            <CardContent className="space-y-3">
              <Illustration name="practise" className="mx-auto w-56" />
              <p className="font-bold">How it works</p>
              <ol className="space-y-2 text-sm text-muted-foreground">
                <li>1. Pick multiple choice or written answers.</li>
                <li>2. Choose a topic or the whole course.</li>
                <li>3. Review and edit the questions.</li>
                <li>4. Take a timed exam and get instant marking.</li>
              </ol>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
