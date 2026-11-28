import "server-only";
import { db } from "./db";
import { askText } from "./ai";
import { generateQuestions } from "./questions";

const STOP = new Set(
  "the a an of and or to in on for is are was be by with as at from that this it its into which their what how why when who explain me my please can you does do i".split(" ")
);
const words = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => w.length > 2 && !STOP.has(w)) ?? [];

/** Pick the most relevant chunks of the student's notes for a question (simple keyword retrieval). */
export async function relevantNotes(userId: string, courseId: string | null, query: string, maxChunks = 4) {
  const docs = await db.document.findMany({
    where: { status: "extracted", course: { userId, ...(courseId ? { id: courseId } : {}) } },
    select: { text: true, filename: true, course: { select: { code: true } } },
  });
  const q = new Set(words(query));
  if (!q.size) return { context: "", sources: [] as string[] };
  const chunks: { text: string; src: string; score: number }[] = [];
  for (const d of docs) {
    const paras = d.text.split(/\n{2,}|(?=\n\d+\.\s)|(?=\nWeek \d+)/i);
    let buf = "";
    for (const p of paras) {
      buf += p + "\n";
      if (buf.length > 700) {
        chunks.push({ text: buf.trim(), src: `${d.course.code} · ${d.filename}`, score: 0 });
        buf = "";
      }
    }
    if (buf.trim()) chunks.push({ text: buf.trim(), src: `${d.course.code} · ${d.filename}`, score: 0 });
  }
  for (const c of chunks) {
    const w = words(c.text);
    c.score = w.filter((x) => q.has(x)).length / Math.sqrt(w.length + 1);
  }
  const top = chunks.filter((c) => c.score > 0).sort((a, b) => b.score - a.score).slice(0, maxChunks);
  return {
    context: top.map((c) => `[${c.src}]\n${c.text}`).join("\n\n---\n\n"),
    sources: [...new Set(top.map((c) => c.src))],
  };
}

const QUIZ_RE = /\b(quiz me|test me|practi[cs]e questions?|generate (?:some )?questions|give me (?:\d+ )?(?:practi[cs]e )?questions|make (?:me )?a quiz)\b/i;

export function wantsQuiz(text: string) {
  return QUIZ_RE.test(text);
}

/** Build a quiz from a chat request like "quiz me on stacks with 5 questions". */
export async function quizFromChat(userId: string, courseId: string | null, text: string) {
  const course = courseId
    ? await db.course.findFirst({ where: { id: courseId, userId }, include: { documents: { where: { status: "extracted" } }, topics: true } })
    : await db.course.findFirst({ where: { userId }, include: { documents: { where: { status: "extracted" } }, topics: true }, orderBy: { code: "asc" } });
  if (!course || !course.documents.length) return null;
  const count = Math.min(15, Math.max(3, Number(text.match(/\b(\d{1,2})\b/)?.[1]) || 5));
  const about = text.match(/\b(?:on|about|from)\s+(.+?)(?:\s+with\b|\s+\d|[?.!]|$)/i)?.[1]?.trim();
  const qa = /\b(written|short answer|q ?& ?a|theory)\b/i.test(text);
  const { questions } = await generateQuestions({
    mode: qa ? "qa" : "mcq",
    difficulty: "medium",
    count,
    courseLabel: `${course.code} - ${course.title}`,
    notes: course.documents.map((d) => d.text).join("\n\n"),
    topics: course.topics.map((t) => t.title),
    focusTopic: about ?? null,
  });
  if (!questions.length) return null;
  const set = await db.questionSet.create({
    data: {
      userId,
      courseId: course.id,
      title: `💬 ${course.code} · ${about ?? "Tutor quiz"}`,
      mode: qa ? "qa" : "mcq",
      source: "ai",
      scope: about ?? null,
      timeLimit: qa ? count * 2 : count,
      questions: {
        create: questions.map((q, i) => ({
          order: i,
          topic: q.topic,
          text: q.text,
          options: q.options ? JSON.stringify(q.options) : null,
          answer: q.answer,
          keyPoints: JSON.stringify(q.keyPoints),
          explanation: q.explanation,
        })),
      },
    },
  });
  return { setId: set.id, count: questions.length, course: course.code, about };
}

const SYSTEM = (courseLabel: string, notes: string) => `You are AEON Tutor, a warm, patient study buddy for university and polytechnic students in Africa.
${courseLabel ? `The student is studying ${courseLabel}.` : ""}
How to answer:
- Explain in simple, beginner-friendly language first, then add depth. Use a short relatable example (local African context is welcome: naira, danfo buses, market, jollof).
- For maths, calculations or derivations, solve STEP BY STEP with numbered steps and show each line of working. Write ALL maths in LaTeX: inline as $x^2 + 3x$, and display equations on their own line as $$\\int_0^1 x\\,dx$$.Write chemistry with mhchem inside dollars, e.g. $\\ce{2H2 + O2 -> 2H2O}$. Never use $ for money; write ₦ or "naira".
- Use markdown: short paragraphs, **bold** key terms, bullet lists. Keep answers under ~250 words unless the student asks for more.
- Ground your answer in the student's notes below when they are relevant, and say "From your notes:" when you use them. If the notes don't cover it, answer from general knowledge and say so briefly.
- End with one short check-for-understanding question, or offer: "Want me to quiz you on this?"
- Never invent course facts that contradict the notes. If a question is not academic, gently steer back to studying.
${notes ? `\nSTUDENT'S NOTES (most relevant excerpts):\n${notes}` : "\n(No matching notes found for this question.)"}`;

export async function tutorReply(opts: {
  history: { role: "user" | "assistant"; content: string }[];
  courseLabel: string;
  notes: string;
}) {
  const reply = await askText({ system: SYSTEM(opts.courseLabel, opts.notes), history: opts.history.slice(-12) });
  if (reply) return reply;
  // offline fallback: show the most relevant notes so the student still gets help
  return opts.notes
    ? `I can't reach the AI right now, but here is what your notes say:\n\n${opts.notes.slice(0, 1200)}\n\n*(Add GEMINI_API_KEY for full explanations.)*`
    : "I can't reach the AI right now and couldn't find this in your notes. Try again in a moment, or upload notes for this course.";
}
