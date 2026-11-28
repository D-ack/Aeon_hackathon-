import "server-only";
import { z } from "zod";
import { askJSON, type AiImage } from "./ai";

export type Mode = "mcq" | "qa";
export type Difficulty = "easy" | "medium" | "hard";

/** Normalised question, ready to save. */
export type GenQuestion = {
  topic: string;
  text: string;
  options: string[] | null; // MCQ only, 4 items
  answer: string; // MCQ: "0".."3"; Q&A: model answer
  keyPoints: string[]; // Q&A only
  explanation: string;
};

const McqSchema = z.object({
  questions: z
    .array(
      z.object({
        topic: z.string().min(1).max(120),
        question: z.string().min(5),
        options: z.array(z.string().min(1)).length(4),
        answerIndex: z.number().int().min(0).max(3),
        explanation: z.string().default(""),
      })
    )
    .min(1),
});

const QaSchema = z.object({
  questions: z
    .array(
      z.object({
        topic: z.string().min(1).max(120),
        question: z.string().min(5),
        answer: z.string().min(1),
        keyPoints: z.array(z.string().min(2)).min(1).max(6),
        explanation: z.string().default(""),
      })
    )
    .min(1),
});

const DIFF: Record<Difficulty, string> = {
  easy: "EASY: recall of definitions and basic facts.",
  medium: "MEDIUM: understanding and simple application, typical of a university test.",
  hard: "HARD: multi-step application, analysis and tricky distractors, typical of final exams.",
};

const SYSTEM =
  "You are AEON, an expert university examiner for African universities and polytechnics. You write clear, accurate exam questions strictly from the student's own course notes. Write any maths in LaTeX inside dollar signs (e.g. $\\frac{dy}{dx} = 3x^2$) and chemistry with mhchem (e.g. $\\ce{H2SO4}$). Never use $ for money.";

function fromMcq(q: z.infer<typeof McqSchema>["questions"][number]): GenQuestion {
  return {
    topic: q.topic,
    text: q.question,
    options: q.options.map((o) => o.replace(/^[A-D][.)]\s*/i, "")),
    answer: String(q.answerIndex),
    keyPoints: [],
    explanation: q.explanation,
  };
}

function fromQa(q: z.infer<typeof QaSchema>["questions"][number]): GenQuestion {
  return { topic: q.topic, text: q.question, options: null, answer: q.answer, keyPoints: q.keyPoints, explanation: q.explanation };
}

/** Generate questions from course notes. Returns `source` so the UI can say if AI or offline mode was used. */
export async function generateQuestions(opts: {
  mode: Mode;
  difficulty: Difficulty;
  count: number;
  courseLabel: string;
  notes: string;
  topics: string[];
  focusTopic?: string | null;
}): Promise<{ source: "ai" | "offline"; questions: GenQuestion[] }> {
  const shape =
    opts.mode === "mcq"
      ? `{"questions":[{"topic":"<one of the topics>","question":"...","options":["...","...","...","..."],"answerIndex":0,"explanation":"why the answer is right, 1-2 sentences"}]}`
      : `{"questions":[{"topic":"<one of the topics>","question":"...","answer":"model answer, 2-4 sentences","keyPoints":["point a marker looks for","..."],"explanation":"1-2 sentences"}]}`;
  const prompt = `Course: ${opts.courseLabel}
Write exactly ${opts.count} ${opts.mode === "mcq" ? "multiple-choice questions with 4 options each (one correct, three plausible distractors; vary the position of the correct answer)" : "short-answer questions, each with a model answer and 2-5 key points a marker would look for"}.
Difficulty: ${DIFF[opts.difficulty]}
${opts.focusTopic ? `Focus ONLY on the topic: "${opts.focusTopic}".` : "Spread questions across the course topics."}
Topic tags must come from this list: ${opts.topics.join("; ") || "General"}.
Use only facts from the notes. No "all of the above".
JSON shape: ${shape}

COURSE NOTES:
${opts.notes.slice(0, 150_000)}`;

  if (opts.mode === "mcq") {
    const ai = await askJSON({ system: SYSTEM, prompt, schema: McqSchema });
    if (ai) return { source: "ai", questions: ai.questions.slice(0, opts.count).map(fromMcq) };
  } else {
    const ai = await askJSON({ system: SYSTEM, prompt, schema: QaSchema });
    if (ai) return { source: "ai", questions: ai.questions.slice(0, opts.count).map(fromQa) };
  }
  return { source: "offline", questions: offlineQuestions(opts) };
}

/** Snap & Quiz: read a photo of a board / handwritten notes and make 5 MCQs. */
export async function snapQuiz(image: AiImage): Promise<{ title: string; summary: string; questions: GenQuestion[] } | null> {
  const schema = McqSchema.extend({ title: z.string().min(2).max(80), summary: z.string().default("") });
  const ai = await askJSON({
    system: SYSTEM,
    prompt: `This is a photo of a lecture board, slide or handwritten notes. Read it carefully.
Then write exactly 5 quick multiple-choice questions (4 options, one correct) testing what is in the photo.
Also give a short title for the topic and a one-sentence summary of what the photo covers.
JSON shape: {"title":"...","summary":"...","questions":[{"topic":"...","question":"...","options":["...","...","...","..."],"answerIndex":0,"explanation":"..."}]}`,
    schema,
    images: [image],
  });
  if (!ai) return null;
  return { title: ai.title, summary: ai.summary, questions: ai.questions.slice(0, 5).map(fromMcq) };
}

/* ---------------- Q&A grading ---------------- */

export type Grade = { score: number; hits: string[]; misses: string[]; feedback: string };

const GradeSchema = z.object({
  grades: z.array(
    z.object({
      id: z.string(),
      score: z.number().min(0).max(1),
      hits: z.array(z.string()).default([]),
      misses: z.array(z.string()).default([]),
      feedback: z.string().default(""),
    })
  ),
});

/** Grade typed answers against key points in ONE AI call. Falls back to keyword matching. */
export async function gradeAnswers(
  items: { id: string; question: string; keyPoints: string[]; modelAnswer: string; response: string }[]
): Promise<Record<string, Grade>> {
  const out: Record<string, Grade> = {};
  const toGrade = items.filter((i) => i.response.trim().length > 0);
  for (const i of items) if (!i.response.trim()) out[i.id] = { score: 0, hits: [], misses: i.keyPoints, feedback: "No answer given." };
  if (!toGrade.length) return out;

  const ai = await askJSON({
    system: "You are a fair, encouraging university examiner. Grade strictly against the key points, accept paraphrases and synonyms.",
    prompt: `Grade each student answer. For each item: which key points the answer covers (hits), which it misses (misses), a score from 0 to 1 (fraction of key points covered, partial credit allowed), and ONE short line of feedback addressed to the student.
Copy key point text exactly into hits/misses.
JSON shape: {"grades":[{"id":"...","score":0.5,"hits":["..."],"misses":["..."],"feedback":"..."}]}

ITEMS:
${JSON.stringify(toGrade.map(({ id, question, keyPoints, modelAnswer, response }) => ({ id, question, keyPoints, modelAnswer, studentAnswer: response })), null, 1)}`,
    schema: GradeSchema,
    fast: true,
  });

  for (const i of toGrade) {
    const g = ai?.grades.find((x) => x.id === i.id);
    out[i.id] = g ? { score: g.score, hits: g.hits, misses: g.misses, feedback: g.feedback } : keywordGrade(i.keyPoints, i.response);
  }
  return out;
}

const STOP = new Set("the a an of and or to in on for is are was be by with as at from that this it its into which their".split(" "));
const words = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => w.length > 2 && !STOP.has(w)) ?? [];

function keywordGrade(keyPoints: string[], response: string): Grade {
  const resp = new Set(words(response));
  const hits: string[] = [];
  const misses: string[] = [];
  for (const kp of keyPoints) {
    const w = words(kp);
    const found = w.filter((x) => resp.has(x) || [...resp].some((r) => r.startsWith(x.slice(0, 5)))).length;
    (w.length && found / w.length >= 0.5 ? hits : misses).push(kp);
  }
  const score = keyPoints.length ? hits.length / keyPoints.length : 0;
  return {
    score,
    hits,
    misses,
    feedback: score >= 0.8 ? "Great answer — you covered the key points." : score >= 0.4 ? "Good start. Add the missing points for full marks." : "Review this topic and include the key points listed.",
  };
}

/* ---------------- offline generation (no API key) ---------------- */

function offlineQuestions(opts: { mode: Mode; count: number; notes: string; topics: string[]; focusTopic?: string | null }): GenQuestion[] {
  const sentences = opts.notes
    .replace(/\n+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 40 && s.length < 220);
  const vocab = [...new Set(words(opts.notes).filter((w) => w.length > 5))];
  const topic = (s: string) =>
    opts.focusTopic || opts.topics.find((t) => words(t).some((w) => s.toLowerCase().includes(w))) || opts.topics[0] || "General";
  const out: GenQuestion[] = [];
  for (const s of sentences) {
    if (out.length >= opts.count) break;
    const candidates = words(s).filter((w) => w.length > 5);
    const key = candidates[Math.floor(candidates.length / 2)];
    if (!key) continue;
    if (opts.mode === "mcq") {
      const distractors = vocab.filter((v) => v !== key).sort(() => Math.random() - 0.5).slice(0, 3);
      if (distractors.length < 3) continue;
      const options = [...distractors];
      const idx = out.length % 4;
      options.splice(idx, 0, key);
      out.push({
        topic: topic(s),
        text: `Fill in the blank: ${s.replace(new RegExp(`\\b${key}\\b`, "i"), "_____")}`,
        options,
        answer: String(idx),
        keyPoints: [],
        explanation: `From your notes: “${s}”`,
      });
    } else {
      out.push({
        topic: topic(s),
        text: `Explain in your own words: ${s.split(/[,:;]/)[0]}…`,
        options: null,
        answer: s,
        keyPoints: s.split(/[,;]| and /).map((p) => p.trim()).filter((p) => p.length > 8).slice(0, 4),
        explanation: `From your notes: “${s}”`,
      });
    }
  }
  return out;
}
