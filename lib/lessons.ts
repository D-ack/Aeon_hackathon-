import "server-only";
import { db } from "./db";
import { askText } from "./ai";
import { relevantNotes } from "./tutor";

const SYSTEM = `You are AEON, a patient university lecturer for African university and polytechnic students.
You write a short teaching lesson on ONE topic, grounded in the student's own lecture notes, before they practise with a quiz.

Format (markdown):
## What you'll learn
2-3 bullet points.
## The idea
Explain the concept simply first, then add the precise definition. Bold the key terms.
## Worked example
At least one fully worked example with numbered steps. Use a relatable local example where it helps (naira, danfo, market).
## Common mistakes
2-3 bullets.
## Quick recap
3-5 bullets the student should remember for the exam.

Rules:
- Write ALL maths in LaTeX: inline $x^2$, display equations on their own line with $$...$$.
- Write chemistry with mhchem inside dollars, e.g. $\\ce{2H2 + O2 -> 2H2O}$.
- Never use $ for money; write ₦ or "naira".
- Stay faithful to the notes; if the notes are thin, fill in standard textbook knowledge without contradicting them.
- About 350-600 words. No preamble, start with the first heading.`;

/** Fallback when AI is off: the topic summary plus the most relevant excerpts of the student's notes. */
function offlineLesson(title: string, summary: string | null, context: string) {
  const excerpt = context
    ? context
        .split("\n\n---\n\n")
        .map((c) => c.replace(/^\[[^\]]*\]\n/, ""))
        .join("\n\n")
        .slice(0, 3500)
    : "";
  return [
    `## ${title}`,
    summary ?? "",
    excerpt ? "## From your notes\n\n" + excerpt : "_No notes found for this topic yet. Upload your lecture notes to get a full lesson._",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Return the teaching lesson for a topic, writing (and caching) it on first use. */
export async function lessonFor(userId: string, topicId: string, opts: { refresh?: boolean } = {}) {
  const topic = await db.topic.findFirst({
    where: { id: topicId, course: { userId } },
    include: { course: { select: { id: true, code: true, title: true } } },
  });
  if (!topic) return null;
  if (topic.lesson && !opts.refresh) return { topic, content: topic.lesson, cached: true };

  const { context } = await relevantNotes(userId, topic.course.id, `${topic.title} ${topic.summary ?? ""}`, 6);
  const reply = await askText({
    system: SYSTEM,
    maxTokens: 3000,
    history: [
      {
        role: "user",
        content: `Course: ${topic.course.code} - ${topic.course.title}
Topic: ${topic.title}${topic.week ? ` (week ${topic.week})` : ""}
${topic.summary ? `Summary: ${topic.summary}\n` : ""}
LECTURE NOTES (most relevant excerpts):
${context || "(no matching notes found)"}

Write the lesson now.`,
      },
    ],
  });

  const content = reply ?? offlineLesson(topic.title, topic.summary, context);
  // Only cache real AI lessons, so an offline fallback is retried once AI is back.
  if (reply) await db.topic.update({ where: { id: topic.id }, data: { lesson: content } });
  return { topic, content, cached: false };
}
