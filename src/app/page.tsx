import Link from "next/link";
import { ArrowRight, Bot, Camera, Dumbbell, HeartPulse } from "lucide-react";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

const FEATURES = [
  {
    icon: HeartPulse,
    title: "AI Health Score",
    text: "A daily 0–100 score across nutrition, hydration, exercise, sleep and recovery — with reasons why it changed.",
  },
  {
    icon: Camera,
    title: "Photo Food Tracking",
    text: "Snap a meal photo and AI estimates calories, macros, portion size and a health rating instantly.",
  },
  {
    icon: Dumbbell,
    title: "AI Workout Coach",
    text: "Progressive overload suggestions, plateau detection and recovery advice based on your training history.",
  },
  {
    icon: Bot,
    title: "Personal AI Coach",
    text: "Ask anything — your coach knows your full history and answers with your real data.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-surface-light dark:bg-surface-dark">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg font-bold text-white">
            L
          </span>
          <span className="text-lg font-bold tracking-tight">{APP_NAME}</span>
        </div>
        <nav className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Log in
          </Link>
          <Link href="/register" className="btn-primary">
            Get started
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        <section className="py-20 text-center sm:py-28">
          <p className="mb-4 inline-block rounded-full bg-brand-50 px-4 py-1.5 text-sm font-semibold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
            {APP_TAGLINE}
          </p>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
            Your AI-powered personal health assistant
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
            Track nutrition, workouts, hydration and sleep. Upload food photos for instant
            calorie estimates. Get a daily AI Health Score and coaching that actually knows you.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link href="/register" className="btn-primary !px-8 !py-3 !text-base">
              Start free <ArrowRight size={18} />
            </Link>
          </div>
        </section>

        <section className="grid gap-6 pb-24 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card animate-fade-up">
              <div className="mb-4 inline-flex rounded-xl bg-brand-50 p-3 text-brand-600 dark:bg-brand-950 dark:text-brand-400">
                <Icon size={24} />
              </div>
              <h2 className="mb-2 text-lg font-semibold">{title}</h2>
              <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
