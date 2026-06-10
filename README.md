# LifeScore

**Track. Improve. Transform.**

An AI-powered personal health assistant: track nutrition, workouts, hydration and sleep,
upload food photos for instant calorie estimation, and get a daily AI Health Score with
coaching grounded in your real data.

Built mobile-first with an Apple Health-inspired design, light/dark mode, and PWA support —
deployable entirely on free tiers (Vercel + Supabase).

## Features (MVP)

- **Email/password auth** with Supabase, profile onboarding (age, height, weight, goals,
  activity level) and auto-calculated calorie/protein targets
- **Dashboard** — AI Health Score ring with pillar breakdowns, daily tasks, calories
  remaining, protein progress, water ring, workout & sleep status, 30-day weight trend,
  recent meals, AI recommendations, motivational quote, quick actions
- **AI Health Score** — deterministic baseline scoring refined by the AI provider; explains
  *why* the score changed and gives actionable recommendations; stored daily, never deleted
- **Daily task system** — auto-generated repeating tasks; completion feeds the score
- **Daily health tracker** — weight, body fat, muscle, BMI (auto-computed), blood pressure,
  resting HR, blood sugar, oxygen, temperature, sleep, meditation, vitamins, supplements,
  medication, alcohol, smoking, steps, notes — full immutable history
- **Food tracker** — upload a meal photo; AI vision estimates calories, macros, portion
  size, meal type, health rating and confidence; searchable/filterable meal history with
  photos stored in Supabase Storage
- **Water tracker** — quick buttons (250ml–1L + custom), animated progress ring, weekly chart
- **Workouts** — category-based exercise library (seeded), set/rep/RPE logging, session
  history, and an **AI Workout Coach** that suggests progressive overload, detects plateaus
  and advises recovery
- **Goals** — targets for weight, body fat, muscle, calories, protein, water, steps, workout
  frequency and sleep with live progress bars
- **Habit tracker** — streaks with 7-day heat strips
- **Progress** — interactive Recharts graphs (health score, body composition, nutrition,
  training volume) with 7D/30D/90D/1Y/All filters
- **AI Coach** — conversational assistant that knows your full history (profile, scores,
  logs, meals, sets) and persists conversations

## Tech stack

| Layer       | Choice                                   |
| ----------- | ---------------------------------------- |
| Frontend    | Next.js 15 (App Router), React 19, TypeScript |
| Styling     | TailwindCSS, Framer Motion animations    |
| Charts      | Recharts                                 |
| State       | Zustand                                  |
| Forms       | React Hook Form + Zod                    |
| Backend     | Next.js API Routes                       |
| Database    | Supabase PostgreSQL (RLS on every table) |
| Auth        | Supabase Auth (email & password)         |
| Storage     | Supabase Storage (meal/progress photos, avatars) |
| AI          | Modular provider layer (`src/lib/ai`) — OpenAI today, pluggable |
| Hosting     | Vercel free tier                         |

## Getting started

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the SQL editor and run `supabase/migrations/0001_initial_schema.sql`.
   This creates all tables, RLS policies, triggers and seed data. The script is
   idempotent — safe to re-run if anything fails partway.
3. **Storage:** the script tries to create the buckets and storage policies too, but in
   newer Supabase projects the SQL editor isn't allowed to modify `storage.objects`
   (you'd see a notice like *"must be owner of table objects"*). If the script printed a
   `Skipped storage…` notice, set storage up in the Dashboard instead:
   1. **Storage → New bucket**, create three buckets:
      - `meal-photos` — public
      - `progress-photos` — private
      - `avatars` — public
   2. **Storage → Policies**, for each bucket add policies (target role `authenticated`):
      - `meal-photos` — INSERT with check
        `bucket_id = 'meal-photos' and auth.uid()::text = (storage.foldername(name))[1]`,
        and SELECT using `bucket_id = 'meal-photos'`
      - `progress-photos` — ALL using
        `bucket_id = 'progress-photos' and auth.uid()::text = (storage.foldername(name))[1]`
      - `avatars` — INSERT with check
        `bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]`,
        and SELECT using `bucket_id = 'avatars'`
4. In **Authentication → Providers**, ensure Email is enabled. For local development you
   may want to disable email confirmation.

### 2. Environment

```bash
cp .env.example .env.local
```

Fill in your Supabase URL/anon key and an OpenAI API key (the app degrades gracefully
without one: health scores fall back to the deterministic baseline and AI features show a
friendly "not configured" message).

### 3. Run

```bash
npm install
npm run dev
```

Open http://localhost:3000.

### 4. Deploy

Push to GitHub and import the repo in [Vercel](https://vercel.com). Add the same
environment variables in the Vercel project settings. Done.

## Architecture

```
src/
├── app/
│   ├── (auth)/            # login, register
│   ├── (app)/             # protected app: dashboard, tracker, food, water,
│   │                      # workouts, progress, goals, habits, coach, settings
│   └── api/ai/            # health-score, analyze-food, coach, workout-coach
├── components/
│   ├── ui/                # Card, ProgressRing, ProgressBar, Spinner, ThemeToggle
│   ├── charts/            # Recharts wrappers
│   └── layout/            # Sidebar (desktop), BottomNav (mobile)
├── lib/
│   ├── ai/                # provider interface + registry + prompts (modular)
│   ├── supabase/          # browser/server/middleware clients
│   ├── server/            # server-side data aggregation for AI context
│   ├── health-score.ts    # deterministic baseline scoring engine
│   ├── validations.ts     # zod schemas
│   └── types.ts           # domain types mirroring the DB schema
├── stores/                # zustand (profile, theme)
└── middleware.ts          # session refresh + route protection
```

### Design principles

- **Modular AI** — app code depends only on the `AiProvider` interface; new providers
  register in one place (`src/lib/ai/index.ts`).
- **History is immutable** — user flows insert/update, never delete health records.
- **RLS everywhere** — every table enforces `auth.uid()` ownership; the anon key is safe
  in the browser.
- **Graceful degradation** — every AI feature has a non-AI fallback or a clear message.
- **Mobile-first** — bottom nav on mobile, sidebar on desktop, PWA-installable.

## Roadmap (per the product spec)

- Phase 3: weekly/monthly PDF reports, gamification UI (XP/levels/badges — schema ready),
  calendar view, health insights feed, notifications
- Phase 4: AI meal planner + shopping list, progress photo comparisons, family sharing,
  admin panel (role column and admin_logs table already in the schema)
- Phase 5: wearable integrations, voice input, native wrappers

## License

MIT
