// One-off: pre-generate 5 MCQ "lesson" questions per seeded topic with Gemini so lessons start instantly in the demo.
// Output: prisma/lessons.json  { "<course code>": { "<topic title>": [question...] } }. Run: node scripts/gen-lessons.mjs
import { readFileSync, writeFileSync, existsSync } from "fs";
import { GoogleGenAI } from "@google/genai";
import { PrismaClient } from "@prisma/client";

const key = readFileSync(".env", "utf8").match(/^GEMINI_API_KEY=(.*)$/m)?.[1]?.trim();
if (!key) throw new Error("GEMINI_API_KEY missing");
const ai = new GoogleGenAI({ apiKey: key, httpOptions: { timeout: 90000 } });
const db = new PrismaClient();
const OUT = "prisma/lessons.json";
const out = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};

const courses = await db.course.findMany({
  where: { user: { email: "demo@aeon.app" } },
  include: { topics: { orderBy: { order: "asc" } }, documents: { where: { status: "extracted" } } },
});

const jobs = [];
for (const c of courses) {
  out[c.code] ??= {};
  const notes = c.documents.map((d) => d.text).join("\n\n");
  for (const t of c.topics) {
    if (out[c.code][t.title]?.length >= 5) continue;
    jobs.push({ code: c.code, title: c.title, topic: t.title, notes });
  }
}

async function gen(j) {
  for (const model of ["gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"]) {
    try {
      const r = await ai.models.generateContent({
        model,
        contents: `Course: ${j.code} - ${j.title}. Topic: "${j.topic}".
Write 5 short, clear multiple-choice questions for a bite-sized lesson on ONLY this topic, easy to medium, for university students. 4 options each, one correct, vary the correct position, no "all of the above". Each has a 1-2 sentence friendly explanation.
Use the notes where relevant, plus standard knowledge of the topic.
JSON: {"questions":[{"question":"...","options":["...","...","...","..."],"answerIndex":0,"explanation":"..."}]}
NOTES:\n${j.notes.slice(0, 20000)}`,
        config: { responseMimeType: "application/json", temperature: 0.5 },
      });
      const qs = JSON.parse(r.text).questions.filter((q) => q.options?.length === 4 && q.answerIndex >= 0 && q.answerIndex < 4);
      if (qs.length >= 3) return qs.slice(0, 5);
    } catch (e) {
      console.warn(model, j.topic, e.status ?? e.message);
    }
  }
  return null;
}

let i = 0;
async function worker() {
  while (i < jobs.length) {
    const j = jobs[i++];
    const qs = await gen(j);
    if (qs) {
      out[j.code][j.topic] = qs;
      writeFileSync(OUT, JSON.stringify(out, null, 1));
      console.log("ok", j.code, j.topic);
    } else console.log("FAILED", j.code, j.topic);
  }
}
await Promise.all([worker(), worker(), worker(), worker(), worker()]);
await db.$disconnect();
console.log("done", jobs.length, "jobs");
