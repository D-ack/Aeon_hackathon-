<p align="center">
  <img src="public/icons/icon.svg" alt="AEON logo" width="88" />
</p>

<h1 align="center">AEON</h1>

<p align="center"><b>An AI study companion for university and polytechnic students across Africa.</b><br/>
Upload your lecture notes and AEON turns them into lessons, quizzes, a study plan and a personal tutor, on any phone or laptop, even on low data.</p>

<p align="center">
  <a href="https://aeonhackathon.vercel.app"><b>Live demo</b></a> ·
  <a href="#run-it-locally">Run locally</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#tech-stack">Tech stack</a>
</p>

<p align="center">
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-black" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178c6" />
  <img alt="Gemini" src="https://img.shields.io/badge/AI-Google%20Gemini-4285f4" />
  <img alt="Supabase" src="https://img.shields.io/badge/DB-Supabase%20Postgres-3ecf8e" />
  <img alt="PWA" src="https://img.shields.io/badge/PWA-installable-0d9488" />
</p>

<p align="center">
  <img src="docs/screenshots/home.png" alt="AEON home screen: daily XP ring, 6-day streak, weekly progress, daily challenge and today's tasks" width="900" />
</p>

---

## Try it

**Live app:** https://aeonhackathon.vercel.app

| Demo account | |
|---|---|
| Email | `demo@aeon.app` |
| Password | `demo1234` |

The demo student, Adaeze (200 Level), already has four courses, a 6-day streak, past exams and topic mastery, so every screen has data to show. To install AEON as an app, use **Install app** in the sidebar on Android, Windows, macOS or Linux, or **Share → Add to Home Screen** on iPhone.

---

## The problem

Most students study in panic mode. Notes pile up all semester, then everyone crams the week before exams.

- **Private tutors are expensive.** Study materials are scattered across PDFs, Word files and photos of the board.
- **Data costs money,** and most study apps are heavy, so they're slow on budget phones.
- **Nothing tells a student which topics they're weak at** until they fail them in the exam.
- **Generic apps aren't built around their own course.** They don't use the student's lecture notes, exam dates or past questions.

## Our solution

AEON is a study partner built on **the student's own material**. A student uploads their lecture notes, and AEON:

1. **Splits the course into topics** in teaching order, mapped to the week each one is taught.
2. **Teaches each topic** with a short lesson written from their notes: the idea, worked examples, common mistakes and a recap.
3. **Quizzes them** with Duolingo-style lessons (instant feedback, hearts, XP, streaks) and graded, timed course tests.
4. **Tracks mastery per topic**, finds weak spots, and recommends videos and targeted practice.
5. **Plans their week** around exam dates and the hours they have, and re-plans after missed days.
6. **Answers questions** through an AI tutor grounded in their notes, with step-by-step maths and properly rendered equations and chemistry.

---

## Features

### 📚 Courses built from your notes
- Upload **PDF, Word (.docx) or text** notes and an optional scheme of work. Text is extracted on the server.
- Gemini splits the course into 6 to 15 topics with week numbers and summaries. If the AI is unavailable, AEON falls back to heading-based extraction.
- Upload an **exam timetable** (text or photo) and AEON reads the exam dates and venues automatically.

### 🎓 Learn, then quiz, or quiz only
- Every topic has a **taught lesson** (what you'll learn, the idea, a worked example, common mistakes, a quick recap). It's written from the student's notes and saved after the first view.
- The learning path lets students choose **Learn, then quiz** or **Quiz only** for each topic.
- **Checkpoints** after every four topics, then a final **graded course test** (timed, 70% to pass).

### 🔥 Daily habit loop
- Streaks, a daily XP goal ring, levels, badges and a **daily challenge**.
- Lessons have instant feedback: green "Excellent!" or red "Not quite" with the right answer and an explanation, plus hearts, combos, sounds and confetti.

### 📝 Exams and practice
- Quiz builder: MCQ or written answers, any topic or the whole document, with difficulty and time limit.
- Timed exam engine: countdown, auto-submit, question navigator, mark for review, keyboard shortcuts. Answers are never sent to the browser.
- **Written answers are graded by AI** against key points, with hits, misses and feedback.
- Past questions per course, plus **Snap & Quiz**: photograph the board and get five questions.

### 🤖 AI tutor
- Chat with saved history, grounded in the student's own notes ("From your notes: …").
- Maths worked **step by step**, with **LaTeX equations and chemistry** (`\ce{2H2 + O2 -> 2H2O}`) rendered by KaTeX.
- "Explain this answer" from any result. "Quiz me on stacks with 5 questions" creates a real quiz.

### 📈 Progress and planning
- Score history, performance by course, and topic mastery (recency-weighted).
- Weak topics with recommended videos, alternatives and "Practise weak topics".
- A study plan within a daily hours budget, revision mode within 14 days of an exam, reminders with repeats, browser notifications and an academic calendar.

### 📱 Built for African students
- **Installable PWA** for Android, iPhone, Windows, macOS and Linux, with an offline fallback page.
- **Low-data mode** hides illustrations, thumbnails and charts.
- **Works without AI:** every AI feature has an offline fallback.
- Local examples in lessons (naira, danfo, market), and ₦ instead of $.

---

## How it works

```mermaid
flowchart LR
  A[Upload notes<br/>PDF · DOCX · photo] --> B[Text extraction<br/>pdf-parse · mammoth]
  B --> C[Gemini: topics<br/>+ week mapping]
  C --> D[Learning path]
  D --> E[Taught lesson<br/>per topic]
  D --> F[Quiz / checkpoint<br/>/ course test]
  E --> F
  F --> G[Grading + XP<br/>streaks, badges]
  G --> H[Topic mastery]
  H --> I[Weak topics<br/>+ videos]
  H --> J[Study plan<br/>+ reminders]
  K[AI tutor] <-->|notes retrieval| B
```

- **AI layer** (`lib/ai.ts`): every call goes through `askJSON`, which validates the JSON with Zod, or `askText`. Both use a fallback list of Gemini models and a timeout, and return `null` so each feature can fall back to offline logic.
- **Grounding** (`lib/tutor.ts`): keyword retrieval over the student's uploaded notes feeds the tutor and the lesson writer.
- **Security:** row-level security is on for every table with no policies, so Supabase's public API exposes nothing. Only the Next.js server talks to the database, through Prisma. Passwords are hashed with bcrypt, and sessions are httpOnly cookies.

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | **Next.js 15** (App Router, Server Actions, Turbopack), **React 19**, **TypeScript** |
| UI | **Tailwind CSS v4**, **shadcn/ui** (Radix), lucide icons, Inter |
| AI | **Google Gemini** (`@google/genai`): topics, lessons, questions, grading, tutor, vision for Snap & Quiz |
| Maths | **KaTeX** + **mhchem** via `remark-math` / `rehype-katex` |
| Database | **Supabase Postgres** via **Prisma 6** (pooled connections through Supavisor) |
| Documents | `pdf-parse`, `mammoth` |
| Hosting | **Vercel** (London region, next to the database) |
| Offline | PWA manifest, service worker, offline page |

---

## Run it locally

**Requirements:** Node.js 20 or newer, a Supabase project (free tier) and a Gemini API key (free at [aistudio.google.com](https://aistudio.google.com)). Without the key, AEON still works using its offline fallbacks.

```bash
git clone https://github.com/D-ack/Aeon_hackathon-.git
cd Aeon_hackathon-
npm install
cp .env.example .env      # then fill in the values below
npm run db:setup          # creates tables, locks down RLS, seeds the demo student
npm run dev               # http://localhost:3000
```

### Environment variables

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Supabase **transaction pooler** URL (port 6543) with `?pgbouncer=true&connection_limit=5&pool_timeout=30` |
| `DIRECT_URL` | Supabase **session pooler** URL (port 5432), used for schema pushes |
| `GEMINI_API_KEY` | Google Gemini API key (optional; offline fallbacks are used without it) |
| `GEMINI_MODEL` | Comma-separated model fallback list for heavier tasks |
| `GEMINI_FAST_MODEL` | Comma-separated model fallback list for chat and lessons |
| `YOUTUBE_API_KEY` | Optional; live video recommendations instead of the built-in list |

Both database URLs are in Supabase under **Connect**.

### Scripts

| Command | Does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build && npm start` | Production build (needed to test PWA install) |
| `npm run db:setup` | Push the schema, apply RLS (`supabase/rls.sql`) and seed |
| `npm run db:reset` | Wipe and reseed the database |

Sample files to upload are in `samples/`: `ECO101_notes.txt` and `exam_timetable.txt`.

---

## Project structure

```
app/
  (auth)/            login, signup, password reset
  (app)/             signed-in app: home, courses, practise, tutor, plan, analytics, weak-topics, profile
    courses/[id]/topics/[topicId]/   taught lesson for one topic
  learn/[id]        full-screen Duolingo-style lesson player
  actions/           server actions (auth, courses, practise, learn, tutor, plan, insights, profile)
components/          UI (shadcn in components/ui), nav, rich-text (Markdown + KaTeX), learn, practise, tutor
lib/                 ai, topics, lessons, questions, tutor, mastery, gamify, plan, extract, db
prisma/              schema, seed, pre-generated demo lessons
supabase/rls.sql     row-level security lock-down
public/              PWA icons, illustrations, service worker, offline page
docs/DEVELOPMENT.md  build-phase notes
```

---

## What's next

- **Class leaderboards** and study groups among coursemates
- **Shareable quiz links** so a course rep can send a quiz to the whole class
- **Offline lesson packs** that download a course for students with poor connectivity
- **Department partnerships** to load official past questions and schemes of work
- **Voice tutor** in English, Pidgin, Yoruba, Igbo and Hausa

---

## License

Built for a hackathon. All rights reserved by the team.
