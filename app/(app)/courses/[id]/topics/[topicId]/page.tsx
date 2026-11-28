import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, ArrowRightIcon, BookOpenIcon, ListChecksIcon, MessageCircleIcon, RefreshCwIcon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { lessonFor } from "@/lib/lessons";
import { startLesson } from "@/app/actions/learn";
import { LaunchForm } from "@/components/learn/path";
import { Markdown } from "@/components/rich-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export async function generateMetadata({ params }: { params: Promise<{ topicId: string }> }) {
  const { topicId } = await params;
  const t = await db.topic.findUnique({ where: { id: topicId }, select: { title: true } });
  return { title: t ? `Learn: ${t.title}` : "Lesson" };
}

export default async function TopicLessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; topicId: string }>;
  searchParams: Promise<{ refresh?: string }>;
}) {
  const { id, topicId } = await params;
  const { refresh } = await searchParams;
  const user = await requireUser();

  const lesson = await lessonFor(user.id, topicId, { refresh: refresh === "1" });
  if (!lesson || lesson.topic.course.id !== id) notFound();
  const { topic, content } = lesson;

  const siblings = await db.topic.findMany({
    where: { courseId: id },
    orderBy: { order: "asc" },
    select: { id: true, title: true },
  });
  const idx = siblings.findIndex((t) => t.id === topic.id);
  const prev = idx > 0 ? siblings[idx - 1] : null;
  const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;

  return (
    <div className="stagger mx-auto max-w-3xl space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit text-muted-foreground">
        <Link href={`/courses/${id}`}>
          <ArrowLeftIcon /> {topic.course.code}
        </Link>
      </Button>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="secondary" className="gap-1 font-normal">
            <BookOpenIcon /> Lesson {idx + 1} of {siblings.length}
          </Badge>
          {topic.week && <span>Week {topic.week}</span>}
        </div>
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{topic.title}</h1>
        {topic.summary && <p className="text-base text-muted-foreground md:text-lg">{topic.summary}</p>}
      </header>

      <article className="rounded-2xl border bg-card p-5 text-[16px] md:p-8 md:text-[17px] [&_h2]:mt-7 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight">
        <Markdown>{content}</Markdown>
      </article>

      {/* Next step: quiz on what was just taught */}
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 md:flex-row md:items-center md:p-6">
        <div className="flex-1">
          <p className="text-lg font-semibold">Ready to check your understanding?</p>
          <p className="text-sm text-muted-foreground">5 quick questions on {topic.title} · instant feedback · +50 XP</p>
        </div>
        <LaunchForm
          action={startLesson}
          fields={{ courseId: id, topic: topic.title }}
          overlay="Getting your quiz ready…"
          pendingText="Loading"
          className="md:w-56"
        >
          <ListChecksIcon /> Take the quiz
        </LaunchForm>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/tutor?q=${encodeURIComponent(`Help me understand ${topic.title} (${topic.course.code})`)}`}>
              <MessageCircleIcon /> Ask the tutor
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link href={`/courses/${id}/topics/${topic.id}?refresh=1`} prefetch={false}>
              <RefreshCwIcon /> Rewrite lesson
            </Link>
          </Button>
        </div>
        <div className="flex gap-2">
          {prev && (
            <Button asChild variant="ghost" size="sm">
              <Link href={`/courses/${id}/topics/${prev.id}`}>
                <ArrowLeftIcon /> Previous
              </Link>
            </Button>
          )}
          {next && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/courses/${id}/topics/${next.id}`}>
                Next: <span className="max-w-40 truncate">{next.title}</span> <ArrowRightIcon />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
