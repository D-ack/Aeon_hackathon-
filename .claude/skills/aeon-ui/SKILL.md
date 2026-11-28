---
name: aeon-ui
description: AEON's UI system (shadcn/ui + teal theme + illustrations + responsive PWA shell). Use whenever you build or change any AEON screen, component, form, or page so new work matches the existing look and behaviour.
---

# AEON UI skill

AEON is a mobile-first **PWA** (Next.js 15 App Router, Tailwind v4, shadcn/ui "radix-nova", lucide icons, Plus Jakarta Sans). It must look polished and feel smooth on phones (Android/iOS) and desktops (Windows/macOS/Linux). Build fast, but never ship a plain unstyled screen.

## Theme
- **Primary = teal** (`bg-primary`, `text-primary`, `bg-primary/10` tints). Tokens live in `app/globals.css` (`:root` and `.dark`); change colours there, never hard-code hex in components.
- **Amber = streaks, rewards, highlights** (`text-amber-300` on teal, `bg-amber-100 text-amber-800` badges).
- Urgency: `countdownTone(days)` in `lib/dates.ts` (rose ≤7d, amber ≤14d, teal otherwise).
- Gradients for hero cards: `bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 text-white`.
- Radius: cards `rounded-3xl`, inner tiles/inputs `rounded-2xl`/`rounded-xl`. Soft shadows: `shadow-xl shadow-teal-900/5`.

## Components (use these, don't hand-roll)
`components/ui/*` (shadcn): button, card, input, label, badge, select, switch, tabs, progress, separator, sonner, avatar, alert-dialog, sheet, dropdown-menu, skeleton, textarea, tooltip.
Add more with: `npx shadcn@latest add <name> -y`.
Buttons are enlarged for touch (default `h-10`, `lg` = `h-12`, `icon` = `size-10`).

Shared AEON pieces in `components/common.tsx`:
- `PageHeader({title, description, action})` — every page starts with it.
- `SubmitButton` — spinner + pending text, wraps shadcn Button (`variant`, `size` props).
- `FormMessage({state})` — inline error, success becomes a sonner toast.
- `Illustration({name, className})` — teal SVG art, auto-hidden in Low-data mode.
- `LowDataToggle`.
Other: `components/nav.tsx` (BottomNav mobile, SideNav desktop), `components/pwa.tsx` (`InstallButton`), `components/coming-soon.tsx`.

## Layout rules
- App shell `app/(app)/layout.tsx`: **mobile** = sticky blurred header + bottom tab bar (Home, Courses, Practise, Tutor, More); **lg+** = 264px sidebar. Don't add another nav.
- Page root: `<div className="stagger space-y-6">` (staggered rise-in animation).
- Responsive grids: `grid gap-4 lg:grid-cols-3` (main `lg:col-span-2` + side column), lists `sm:grid-cols-2 xl:grid-cols-3`. Forms max `max-w-2xl`.
- Touch targets ≥ 40px; list rows `min-h-14`. Inputs are 16px on mobile (prevents iOS zoom).
- Always handle empty states with an illustration + one line + a primary action.
- Add a `loading.tsx` skeleton for slow routes (see `app/(app)/loading.tsx`).
- Cards that navigate: `transition-all hover:-translate-y-0.5 hover:shadow-lg`.

## Illustrations (`public/illustrations/*.svg`)
`hero-study`, `upload`, `calendar`, `empty-books`, `rocket`, `graduate`, `tutor`, `practise`.
New ones: flat SVG, viewBox `0 0 320 220`, soft blob background `#CCFBF1`, palette `#0D9488 #14B8A6 #5EEAD4 #134E4A` + amber `#F59E0B #FBBF24`, dark-brown skin `#8D5524`, optional inline `<style>` float keyframes. Always render through `<Illustration>` so Low-data mode hides it.

## Forms & data
- Server actions in `app/actions/*` return `{ error?: string; ok?: string }`. Client forms use `useActionState(action, undefined)` + `FormMessage` + `SubmitButton`.
- **shadcn Select in forms:** keep its value in state and post it with your own `<input type="hidden" name=… value={value} />` (Radix's built-in hidden select can post stale values). See `components/profile-form.tsx`.
- React 19 resets forms after an action. If a form shows server data, give it a `key` built from that data so it remounts with fresh values.
- Lists that reorder/delete: `useOptimistic` + `startTransition` (see `components/topic-list.tsx`).
- Destructive actions: `AlertDialog`. Feedback: `toast` from `sonner`.

## AI
All AI goes through `lib/ai.ts` → `askJSON({system, prompt, schema, images?})` (Google Gemini, `GEMINI_API_KEY`, models from `GEMINI_MODEL`, a comma-separated fallback list, default `gemini-3.5-flash,gemini-3.6-flash,gemini-3.5-flash-lite`, 45s timeout each). It returns `null` when AI is off/fails, so every AI feature needs an offline fallback.

## Low-data & PWA
- Anything heavy (illustrations, thumbnails, charts) gets the `heavy` class; `.low-data .heavy` hides it.
- PWA: `app/manifest.ts`, `public/sw.js` (registered in production only), `public/offline.html`, icons in `public/icons` (regenerate with `node scripts/make-icons.mjs`). Keep `start_url` `/home`. Bump `VERSION` in `sw.js` when changing cached assets.
- Respect safe areas: `pt-safe` / `pb-safe` utilities on fixed bars.

## Checklist before finishing a screen
1. Looks right at 375px and 1440px. 2. Empty, loading and error states exist. 3. Uses shadcn + teal tokens only. 4. Works with Low-data on. 5. `npx tsc --noEmit && npm run lint` pass.

## Learning & gamification patterns (Phase 4)
- Tests belong to a course: add new test types to `/courses/[id]` tabs (Learn / Tests / Materials), not new top-level sections.
- Duolingo-style buttons: `rounded-2xl border-b-4` with a darker border colour, `active:translate-y-0.5 active:border-b-2`, uppercase extrabold labels. See `components/learn/path.tsx` `LaunchForm`.
- Any action that takes AI time uses `LaunchForm` (or another `Overlay`) so the student sees a fun loading screen.
- Practice with instant feedback → `/learn/[attemptId]` (LessonRunner). Graded/timed → `/practise/attempts/[id]` (ExamRunner, answers never sent to the client).
- XP/streak/badges come from `lib/gamify.ts`; record activity through `submitAttempt` so streaks stay correct.
