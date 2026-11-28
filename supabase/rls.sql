-- AEON talks to Postgres only from the Next.js server (Prisma, postgres role, bypasses RLS).
-- Enable RLS with NO policies so the public Data API (anon/authenticated keys) can read or write nothing.
alter table public."User" enable row level security;
alter table public."Session" enable row level security;
alter table public."Course" enable row level security;
alter table public."Document" enable row level security;
alter table public."Topic" enable row level security;
alter table public."QuestionSet" enable row level security;
alter table public."Question" enable row level security;
alter table public."Attempt" enable row level security;
alter table public."AttemptAnswer" enable row level security;
alter table public."TopicMastery" enable row level security;
alter table public."VideoProgress" enable row level security;
alter table public."Conversation" enable row level security;
alter table public."ChatMessage" enable row level security;
alter table public."DailyActivity" enable row level security;
alter table public."Reminder" enable row level security;
