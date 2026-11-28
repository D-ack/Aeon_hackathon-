# AEON — AI study companion (PWA)

Next.js 15 + TypeScript, Tailwind v4 + **shadcn/ui** (teal theme), SQLite via Prisma 6, pdf-parse + mammoth, **Google Gemini** for AI.
Installable PWA on Android, iOS, Windows, macOS and Linux.

## Run

```bash
npm install
npm run db:setup      # creates prisma/dev.db and seeds the demo student
npm run dev           # http://localhost:3000
```

Demo login: `demo@aeon.app` / `demo1234`

AI: put a Gemini key in `.env` → `GEMINI_API_KEY=...` (get one at aistudio.google.com). Optional `GEMINI_MODEL`: comma-separated fallback list (default `gemini-3.5-flash,gemini-3.6-flash,gemini-3.5-flash-lite`); a busy or retired model falls through to the next.
Without a key everything still works with offline fallbacks (heading-based topics, text timetable parsing).

PWA install needs a production build over HTTPS (or localhost):
```bash
npm run build && npm start
```
Then use the **Install app** button (sidebar / More tab), or Share › Add to Home Screen on iPhone.

Sample upload files: `samples/ECO101_notes.txt`, `samples/exam_timetable.txt`. `npm run db:reset` wipes and reseeds.

UI rules for new screens: `.claude/skills/aeon-ui/SKILL.md`.

## Demo script (under 5 minutes)

1. **Install & sign in (20s)** — open the app, point at "Install app" (works on Android, iPhone, Windows, Mac, Linux). Log in as `demo@aeon.app` / `demo1234`.
2. **Home = the daily hook (40s)** — 5-day 🔥 streak, daily-goal ring (0/50 XP), week strip, level & XP. *Today's tasks* with auto-ticking checkboxes (study a topic, daily challenge, watch a video, hit goal) and upcoming reminders. Next-exam countdown with readiness and "Revision mode".
3. **Daily challenge, Duolingo-style (50s)** — tap **Play**. Pick an answer → **CHECK** → green "Excellent!" or red "Not quite" with the correct answer and explanation. Show hearts ❤️, combo 🔥, XP, sounds. Finish → confetti, +XP, streak goes to **6 days**, daily goal ring fills.
4. **A course, Coursera-style (60s)** — Courses → **CSC 201**. Progress ring, mastered topics, exam countdown. **Learn** tab: the learning path (crowns = mastered, red = needs work, glowing = up next), checkpoints 🏁 and the trophy **course test**. Tap a topic → **Start lesson** (instant). **Tests** tab: graded course test (70% to pass, history), past questions, custom quizzes, Snap & Quiz. **Materials** tab: uploads, AI topics, exam date.
5. **Graded course test (30s)** — Take the test: 12-min timer, question navigator, mark for review, submit → results with per-topic breakdown and **Explain this answer**.
6. **AI tutor (30s)** — Explain this answer opens the tutor prefilled; or ask "Solve step by step: differentiate x^3 + 2x^2 - 5x". Then "Quiz me on stacks with 5 questions".
7. **Progress (30s)** — Progress tab: score history chart, by-course, topic mastery. Weak topics: videos, alternatives, mark completed, "Practise weak topics".
8. **Study plan (30s)** — Sidebar/More → Study plan: readiness per course, today's plan within the hours budget (change hours → Re-plan), weekly view, reminders (add / edit / complete / repeat), notifications, academic calendar.
9. **Snap & Quiz + Low-data (20s)** — photo of a board → 5 questions. Flip **Low data** to hide images and charts.

## Phase 4 Handoff note

**Restructure:** tests live **inside each course** (no separate practice session). `/courses/[id]` has a Coursera-style header (progress ring, mastered count, best test, exam countdown, Continue) and 3 tabs: **Learn** (Duolingo-style path of topic nodes + checkpoints + final course test), **Tests** (graded course test 70% pass + history, past questions, custom quizzes, Snap & Quiz), **Materials** (uploads, topics, exam date, details). Bottom nav: Home, Courses, Progress, Tutor, More. `/practise` is still reachable ("All quizzes").

**Lessons (Duolingo-style):** `/learn/[attemptId]` full-screen player (`components/learn/lesson-runner.tsx`): one question at a time, CHECK → instant feedback sheet, hearts (3), combo, XP, WebAudio sounds (mutable), vibration, shake, confetti, end screen with XP/accuracy/streak/daily goal. Actions in `app/actions/learn.ts`: `startLesson` (cached `source:"lesson"` set per topic, else Gemini writes 5 MCQs), `startCheckpoint`, `startCourseTest` (10 Qs round-robin across topics, timed, `kind:"test"`), `startDailyChallenge`. 115 lesson questions pre-generated in `prisma/lessons.json` (`node scripts/gen-lessons.mjs`) so demo lessons are instant.

**Daily hook:** `lib/gamify.ts` — XP per attempt (`xpFor`), `DailyActivity` per day, streak/best streak, daily goal (50 XP) ring, weekly goal, level, 8 badges on `/profile`. Home: streak card, daily challenge, today's tasks with checkboxes, upcoming reminders, readiness + revision mode.

**Study plan & reminders:** `lib/plan.ts` `buildPlan` (deterministic, from exam dates, topics, mastery, `User.studyHours`; exams ≤14 days → revision mode with 15-min cycles + timed tests every 3rd day; recomputed on every load so it re-plans after missed days / low scores). `/plan`: readiness per course, today, weekly view, Re-plan with hours budget, reminders CRUD with daily/weekly repeat (`app/actions/plan.ts`), browser notifications (`ReminderNotifier`), academic calendar grouped by course.

**Models added:** Attempt.kind (exam|lesson|challenge|test) + Attempt.xp, User.dailyGoal, User.studyHours, DailyActivity (userId, day, xp, lessons), Reminder (title, type study|exam|assignment|reading, dueAt, recurring none|daily|weekly, done, courseId?).

**Phase 5 ideas (roadmap slide):** skill tracks, leaderboard among classmates, shareable quiz links, offline lesson packs for low data.

## Phase 3 Handoff note

**Stack:** Next.js 15 + TS, Tailwind v4 + shadcn/ui teal theme (follow `.claude/skills/aeon-ui`), SQLite/Prisma 6, Gemini via `lib/ai.ts`: `askJSON` (zod-validated; `fast: true` uses `GEMINI_FAST_MODEL` list) and `askText` (chat, fast list, flash-lite ≈2s). Both return null → offline fallback. PWA. Phases 1–2 done (auth, courses, uploads, topics, quiz builder, timed exams, AI grading, results, past questions, Snap & Quiz).

**Phase 3 built:**
- **Topic mastery** — `lib/mastery.ts` `recomputeMastery(userId)` runs after every submit (recency-weighted 0.6·latest + 0.4·previous per topic); `topicHistory` for trends. Weak < 50, strong > 75.
- **/weak-topics** — focus hero + "Practise weak topics" (`practiseWeak` builds a fresh quiz on the weakest topics and jumps into the exam), per-topic cards with mastery, sparkline trend, 3 recommended videos (YouTube Data API if `YOUTUBE_API_KEY`, else verified built-in list in `lib/videos.ts` with search-card fallback), "Show alternative videos", "Mark completed" (VideoProgress), "Practise this topic", "Back to practice"; all-topics list with improvement deltas; frequently missed questions. Thumbnails hidden in Low-data.
- **/tutor** — chat with saved history (Conversation, ChatMessage), course context picker, answers grounded in notes (`lib/tutor.ts` keyword retrieval → prompt), beginner-friendly, maths step by step, markdown; "quiz me on X with N questions" creates a real question set and links to it. Results page has **Explain this answer** → `/tutor?explain=<attemptAnswerId>` prefilled.
- **/analytics** — average/attempts/best/topics mastered tiles, score-history line chart with hover tooltip (text fallback in Low-data), performance by course, topic mastery bars.
- Sidebar has Weak topics + Analytics; More page links them. Seed adds 8 past exams over two weeks + mastery so screens are alive.

**Models added:** TopicMastery (userId, courseKey = courseId|"none", topic, mastery, attempts, lastScore; unique per user/course/topic), VideoProgress (userId, videoId, topic, completed), Conversation (userId, courseId?, title), ChatMessage (conversationId, role user|assistant, content).

**Files:** `lib/mastery.ts`, `lib/videos.ts`, `lib/tutor.ts`, `app/actions/insights.ts`, `app/actions/tutor.ts`, `components/insights/*` (charts, weak-actions), `components/tutor/chat.tsx`, pages `app/(app)/weak-topics`, `app/(app)/analytics`, `app/(app)/tutor`.

**Test:** `npm run db:reset && npm run dev`, log in `demo@aeon.app` / `demo1234` → Weak topics (3 weak: Sorting, Integration, ODEs) → Practise weak topics → submit → Analytics updates; Tutor → "Solve step by step…" or "Quiz me on stacks with 5 questions"; any wrong answer on a results page → Explain this answer.

## Phase 2 Handoff note

**Stack:** Next.js 15 + TS, Tailwind v4 + shadcn/ui teal theme (follow `.claude/skills/aeon-ui`), SQLite/Prisma 6, Gemini via `lib/ai.ts` `askJSON` (zod-validated JSON, model fallback list in `GEMINI_MODEL`, 45s timeout, returns null → offline fallback). PWA. Phase 1 (auth, onboarding, courses, uploads, topics, Home) is done.

**Phase 2 built:** quiz builder (MCQ or Q&A, course, topic or whole document, difficulty, count, time limit; AI writes questions from notes with topic tag, answer, key points, explanation); review screen (edit/delete questions, rename, time limit, delete set); timed exam engine (countdown, auto-submit at time-up, manual submit with confirm, question navigator, next/prev, mark for review, keyboard A–D/←→/F, progress saved in localStorage, answers never sent to the browser); MCQ auto-scoring; Q&A graded by AI in one batch call (score, hits, misses, one-line feedback; keyword fallback); results page (score ring, by-topic bars, per-question breakdown with explanations, retake); attempt history; seeded past questions per course (`source: "past"`); Snap & Quiz (photo → Gemini vision → 5 MCQs → straight into a 5-min exam).

**Files:** `lib/questions.ts` (generate, grade, snap, offline fallbacks), `app/actions/practise.ts` (createSet, updateQuestion, deleteQuestion, updateSetMeta, deleteSet, startAttempt, submitAttempt, snapAndQuiz), `components/practise/*` (builder-form, exam-runner, question-card, set-forms, snap-form), `components/common.tsx` (`Overlay` portal for full-screen loaders).

**Routes:** `/practise` (hub: sets, past questions, recent results, stats), `/practise/new`, `/practise/sets/[id]`, `/practise/attempts/[id]`, `/practise/attempts/[id]/results`, `/practise/snap`. Still placeholder: `/tutor`.

**Models added:** QuestionSet (mode mcq|qa|mixed, difficulty, source ai|past|snap, scope, timeLimit), Question (topic, text, options JSON[4]|null, answer = index for MCQ or model answer, keyPoints JSON, explanation), Attempt (deadline, submittedAt, score 0–100, correct, total, autoSubmit), AttemptAnswer (response, correct, score 0–1, hits, misses, feedback, flagged). Topic scores per attempt are computable from AttemptAnswer + Question.topic (Phase 3 mastery).

**Test:** `npm run db:setup && npm run dev`, log in `demo@aeon.app` / `demo1234`, Practise › Build a quiz (CSC 201, 5 MCQ) › review › Start exam › submit › results; Past questions › CSC 201 (has a written question graded by AI); Snap & Quiz with any photo of notes.

## Phase 1 Handoff note

**Stack changes:** shadcn/ui (radix-nova) with teal tokens in `app/globals.css`; Google Gemini via `lib/ai.ts` (`askJSON` + zod, `GEMINI_API_KEY`); PWA (`app/manifest.ts`, `public/sw.js`, `public/offline.html`, `public/icons`). UI conventions are in the `aeon-ui` skill: follow it.

**Built:** email/password auth (DB session cookie `aeon_session`), stub reset, onboarding + profile (shadcn Selects, African institutions, "Other" free text), courses CRUD, PDF/Word/text uploads (notes or scheme) with status, exam dates manual or AI-read from timetable file/photo, AI topic extraction mapped to weeks (offline fallback), editable topics (rename, week, reorder, delete, add, regenerate), Home (next-exam countdown, stats, upcoming exams, courses), responsive shell (mobile bottom tabs, desktop sidebar), Low-data toggle (`aeon_lowdata` cookie hides `.heavy`), teal SVG illustrations, install button.

**Routes:** `/login` `/signup` `/reset` `/onboarding` `/home` `/courses` `/courses/[id]` `/profile` `/more`; placeholders `/practise` `/tutor`.

**Models:** User, Session, Course (code, title, examDate, examVenue), Document (kind notes|scheme, status, text), Topic (title, week, summary, order).

**Test:** `npm run db:setup && npm run dev`, log in as demo, open CSC 201, upload a file, edit topics, upload `samples/exam_timetable.txt` on Courses.
