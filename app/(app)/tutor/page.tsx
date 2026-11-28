import Link from "next/link";
import { MessageCircleIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cn, parseList } from "@/lib/utils";
import { deleteConversation } from "@/app/actions/tutor";
import { TutorChat } from "@/components/tutor/chat";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Tutor" };

const LETTERS = ["A", "B", "C", "D"];

export default async function TutorPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; explain?: string; new?: string; q?: string }>;
}) {
  const { c, explain, q: ask } = await searchParams;
  const user = await requireUser();
  const [conversations, courses] = await Promise.all([
    db.conversation.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, take: 20 }),
    db.course.findMany({ where: { userId: user.id }, orderBy: { code: "asc" }, select: { id: true, code: true } }),
  ]);
  const current = c ? conversations.find((x) => x.id === c) ?? null : null;
  const messages = current
    ? await db.chatMessage.findMany({ where: { conversationId: current.id }, orderBy: { createdAt: "asc" } })
    : [];

  // "Explain this answer" from the results page: prefill the wrong question
  let prefill: string | undefined = ask?.slice(0, 500);
  let explainCourse: string | null = null;
  if (explain) {
    const a = await db.attemptAnswer.findFirst({
      where: { id: explain, attempt: { userId: user.id } },
      include: { question: { include: { set: { select: { courseId: true } } } } },
    });
    if (a) {
      const q = a.question;
      const opts = q.options ? parseList(q.options) : null;
      const mine = opts ? (a.response ? `${LETTERS[Number(a.response)]}. ${opts[Number(a.response)]}` : "(no answer)") : a.response || "(no answer)";
      const right = opts ? `${LETTERS[Number(q.answer)]}. ${opts[Number(q.answer)]}` : q.answer;
      prefill = `Please explain this question I got wrong.\n\nQuestion: ${q.text}${opts ? `\nOptions: ${opts.map((o, i) => `${LETTERS[i]}. ${o}`).join(" | ")}` : ""}\nMy answer: ${mine}\nCorrect answer: ${right}\n\nWhy is my answer wrong and how do I get it right next time?`;
      explainCourse = q.set.courseId;
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[230px_1fr]">
      <aside className="hidden xl:block">
        <div className="sticky top-10 space-y-2">
          <Button asChild className="w-full"><Link href="/tutor?new=1"><PlusIcon /> New chat</Link></Button>
          <p className="px-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">History</p>
          <div className="max-h-[calc(100dvh-14rem)] space-y-1 overflow-y-auto">
            {conversations.length === 0 && <p className="px-1 text-sm text-muted-foreground">Your chats appear here.</p>}
            {conversations.map((cv) => (
              <div key={cv.id} className={cn("group flex items-center rounded-xl", cv.id === current?.id ? "bg-primary/10" : "hover:bg-muted")}>
                <Link href={`/tutor?c=${cv.id}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2.5 text-sm">
                  <MessageCircleIcon className="size-4 shrink-0 text-muted-foreground" />
                  <span className={cn("truncate", cv.id === current?.id && "font-semibold text-primary")}>{cv.title}</span>
                </Link>
                <form action={deleteConversation}>
                  <input type="hidden" name="conversationId" value={cv.id} />
                  <Button variant="ghost" size="icon-sm" aria-label="Delete chat" className="opacity-0 group-hover:opacity-100"><Trash2Icon /></Button>
                </form>
              </div>
            ))}
          </div>
        </div>
      </aside>

      <div className="min-w-0 space-y-3">
        {conversations.length > 0 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 xl:hidden">
            {conversations.slice(0, 8).map((cv) => (
              <Link
                key={cv.id}
                href={`/tutor?c=${cv.id}`}
                className={cn("shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium", cv.id === current?.id ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground")}
              >
                {cv.title.slice(0, 28)}
              </Link>
            ))}
          </div>
        )}
        <TutorChat
          key={(current?.id ?? "new") + (explain ?? "")}
          conversationId={current?.id ?? null}
          initialMessages={messages.map((m) => ({ id: m.id, role: m.role as "user" | "assistant", content: m.content }))}
          courses={courses}
          initialCourse={current?.courseId ?? explainCourse}
          prefill={prefill}
        />
      </div>
    </div>
  );
}
