"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUpIcon, PlusIcon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { sendMessage, type ChatMsg } from "@/app/actions/tutor";
import { Illustration } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  "Explain recursion like I'm a beginner, with an example",
  "Solve step by step: differentiate x^3 + 2x^2 - 5x",
  "What's the difference between a stack and a queue?",
  "Quiz me on hashing with 5 questions",
];

function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: (p) => <p className="mb-2 last:mb-0 leading-relaxed" {...p} />,
        ul: (p) => <ul className="mb-2 list-disc space-y-1 pl-5" {...p} />,
        ol: (p) => <ol className="mb-2 list-decimal space-y-1 pl-5" {...p} />,
        strong: (p) => <strong className="font-semibold text-foreground" {...p} />,
        h1: (p) => <p className="mb-1 font-bold" {...p} />,
        h2: (p) => <p className="mb-1 font-bold" {...p} />,
        h3: (p) => <p className="mb-1 font-bold" {...p} />,
        code: (p) => <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em]" {...p} />,
        pre: (p) => <pre className="mb-2 overflow-x-auto rounded-xl bg-muted p-3 text-sm" {...p} />,
        table: (p) => <div className="mb-2 overflow-x-auto"><table className="w-full text-sm" {...p} /></div>,
        th: (p) => <th className="border-b px-2 py-1 text-left font-semibold" {...p} />,
        td: (p) => <td className="border-b px-2 py-1" {...p} />,
        a: ({ href = "", children }) =>
          href.startsWith("/") ? (
            <Link href={href} className="my-1 inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 font-semibold text-primary-foreground no-underline hover:bg-primary/90">
              {children}
            </Link>
          ) : (
            <a href={href} target="_blank" rel="noreferrer" className="font-medium text-primary underline underline-offset-2">{children}</a>
          ),
      }}
    >
      {children}
    </ReactMarkdown>
  );
}

export function TutorChat({
  conversationId: initialId,
  initialMessages,
  courses,
  initialCourse,
  prefill,
}: {
  conversationId: string | null;
  initialMessages: ChatMsg[];
  courses: { id: string; code: string }[];
  initialCourse: string | null;
  prefill?: string;
}) {
  const router = useRouter();
  const [conversationId, setConversationId] = useState(initialId);
  const [messages, setMessages] = useState<ChatMsg[]>(initialMessages);
  const [text, setText] = useState(prefill ?? "");
  const [courseId, setCourseId] = useState(initialCourse ?? "all");
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, pending]);
  useEffect(() => {
    if (prefill) inputRef.current?.focus();
  }, [prefill]);

  const send = (value?: string) => {
    const msg = (value ?? text).trim();
    if (!msg || pending) return;
    const temp: ChatMsg = { id: `tmp-${Date.now()}`, role: "user", content: msg };
    setMessages((m) => [...m, temp]);
    setText("");
    start(async () => {
      const res = await sendMessage({ conversationId, courseId: courseId === "all" ? null : courseId, text: msg });
      if ("error" in res) {
        toast.error(res.error);
        setMessages((m) => m.filter((x) => x.id !== temp.id));
        setText(msg);
        return;
      }
      setMessages((m) => [...m.filter((x) => x.id !== temp.id), res.user, res.reply]);
      if (!conversationId) {
        setConversationId(res.conversationId);
        window.history.replaceState(null, "", `/tutor?c=${res.conversationId}`);
        router.refresh();
      }
    });
  };

  return (
    <div className="flex h-[calc(100dvh-12.5rem)] min-h-[420px] flex-col overflow-hidden rounded-3xl border bg-card lg:h-[calc(100dvh-9rem)]">
      <div className="flex items-center gap-2 border-b px-3 py-2.5">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
          <SparklesIcon className="size-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">AEON Tutor</p>
          <p className="truncate text-xs text-muted-foreground">Answers from your notes · maths step by step</p>
        </div>
        <Select value={courseId} onValueChange={setCourseId}>
          <SelectTrigger className="w-32 sm:w-40" aria-label="Course for context"><SelectValue /></SelectTrigger>
          <SelectContent position="popper" align="end">
            <SelectItem value="all">All courses</SelectItem>
            {courses.map((c) => <SelectItem key={c.id} value={c.id}>{c.code}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button asChild variant="ghost" size="icon" aria-label="New chat">
          <Link href="/tutor?new=1"><PlusIcon /></Link>
        </Button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-3 py-4 md:px-5">
        {messages.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <Illustration name="tutor" className="w-48 md:w-56" />
            <p className="text-lg font-bold">What are you studying today?</p>
            <p className="max-w-sm text-sm text-muted-foreground">Ask any academic question. I&apos;ll use your uploaded notes, explain simply, and can quiz you.</p>
            <div className="grid w-full max-w-xl gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-2xl border bg-background px-3 py-2.5 text-left text-sm transition-all hover:border-primary/40 hover:bg-primary/5"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cn("animate-rise flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[88%] rounded-3xl px-4 py-3 text-[15px] md:max-w-[75%]",
                m.role === "user" ? "rounded-br-lg bg-primary text-primary-foreground" : "rounded-bl-lg bg-muted/70 text-foreground"
              )}
            >
              {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : <Markdown>{m.content}</Markdown>}
            </div>
          </div>
        ))}
        {pending && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1.5 rounded-3xl rounded-bl-lg bg-muted/70 px-4 py-3.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-2 animate-bounce rounded-full bg-primary/60" style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex items-end gap-2 border-t p-2.5"
      >
        <Textarea
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          placeholder="Ask anything… e.g. “Explain Big-O with an example”"
          className="max-h-40 min-h-11 resize-none rounded-2xl"
          aria-label="Message"
        />
        <Button type="submit" size="icon" disabled={pending || !text.trim()} aria-label="Send" className="rounded-2xl">
          <ArrowUpIcon />
        </Button>
      </form>
    </div>
  );
}
