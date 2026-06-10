"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format, subDays } from "date-fns";
import {
  Apple,
  Bot,
  Camera,
  Droplets,
  Dumbbell,
  Moon,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useProfileStore } from "@/stores/profile";
import { DEFAULT_DAILY_TASKS, quoteOfTheDay } from "@/lib/constants";
import { formatMl, scoreColor, scoreLabel, todayISO } from "@/lib/utils";
import type { HealthScore, Meal, Task, WorkoutSession } from "@/lib/types";
import { Card, CardTitle } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { PageSpinner } from "@/components/ui/Spinner";
import { WeightTrendChart } from "@/components/charts/WeightTrendChart";

interface DashboardData {
  score: HealthScore | null;
  tasks: Task[];
  calories: number;
  protein: number;
  waterMl: number;
  sleepHours: number | null;
  workouts: WorkoutSession[];
  meals: Meal[];
  weightSeries: Array<{ date: string; weight: number }>;
}

export default function DashboardPage() {
  const supabase = createClient();
  const router = useRouter();
  const { profile, loading: profileLoading, fetch: fetchProfile } = useProfileStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [scoring, setScoring] = useState(false);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const today = todayISO();
    const monthAgo = format(subDays(new Date(), 30), "yyyy-MM-dd");

    // Ensure today's default tasks exist (idempotent via unique constraint)
    await supabase.from("tasks").upsert(
      DEFAULT_DAILY_TASKS.map((t) => ({
        user_id: user.id,
        task_date: today,
        title: t.title,
        category: t.category,
      })),
      { onConflict: "user_id,task_date,title", ignoreDuplicates: true }
    );

    const [scoreRes, tasksRes, mealsRes, waterRes, logsRes, workoutsRes, weightRes] =
      await Promise.all([
        supabase.from("health_scores").select("*").eq("user_id", user.id).eq("score_date", today).maybeSingle(),
        supabase.from("tasks").select("*").eq("user_id", user.id).eq("task_date", today).order("created_at"),
        supabase.from("meals").select("*").eq("user_id", user.id).eq("log_date", today).order("eaten_at", { ascending: false }),
        supabase.from("water_logs").select("amount_ml").eq("user_id", user.id).eq("log_date", today),
        supabase.from("daily_logs").select("sleep_hours").eq("user_id", user.id).eq("log_date", today).not("sleep_hours", "is", null).order("logged_at", { ascending: false }).limit(1),
        supabase.from("workout_sessions").select("*").eq("user_id", user.id).eq("log_date", today),
        supabase.from("daily_logs").select("log_date, weight_kg").eq("user_id", user.id).gte("log_date", monthAgo).not("weight_kg", "is", null).order("log_date"),
      ]);

    const meals = (mealsRes.data ?? []) as Meal[];
    setData({
      score: (scoreRes.data as HealthScore | null) ?? null,
      tasks: (tasksRes.data ?? []) as Task[],
      calories: meals.reduce((s, m) => s + (m.calories ?? 0), 0),
      protein: meals.reduce((s, m) => s + Number(m.protein_g ?? 0), 0),
      waterMl: (waterRes.data ?? []).reduce((s, w) => s + w.amount_ml, 0),
      sleepHours: logsRes.data?.[0]?.sleep_hours ?? null,
      workouts: (workoutsRes.data ?? []) as WorkoutSession[],
      meals,
      weightSeries: (weightRes.data ?? []).map((l) => ({
        date: l.log_date,
        weight: Number(l.weight_kg),
      })),
    });
  }, [supabase]);

  useEffect(() => {
    fetchProfile();
    load();
  }, [fetchProfile, load]);

  useEffect(() => {
    if (!profileLoading && profile && !profile.onboarded) {
      router.push("/onboarding");
    }
  }, [profile, profileLoading, router]);

  async function toggleTask(task: Task) {
    if (!data) return;
    const completed = !task.completed;
    setData({
      ...data,
      tasks: data.tasks.map((t) => (t.id === task.id ? { ...t, completed } : t)),
    });
    await supabase
      .from("tasks")
      .update({ completed, completed_at: completed ? new Date().toISOString() : null })
      .eq("id", task.id);
  }

  async function refreshScore() {
    setScoring(true);
    try {
      const res = await fetch("/api/ai/health-score", { method: "POST" });
      if (res.ok) {
        const score = (await res.json()) as HealthScore;
        setData((d) => (d ? { ...d, score } : d));
      }
    } finally {
      setScoring(false);
    }
  }

  if (profileLoading || !data || !profile) return <PageSpinner />;

  const caloriesRemaining = Math.max(0, profile.daily_calorie_goal - data.calories);
  const tasksDone = data.tasks.filter((t) => t.completed).length;
  const score = data.score;

  const pillars = score
    ? [
        { label: "Nutrition", value: score.nutrition_score },
        { label: "Hydration", value: score.hydration_score },
        { label: "Exercise", value: score.exercise_score },
        { label: "Sleep", value: score.sleep_score },
        { label: "Recovery", value: score.recovery_score },
      ]
    : [];

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Hi, {profile.name.split(" ")[0]} 👋</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {format(new Date(), "EEEE, d MMMM")}
          </p>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Health score */}
        <Card index={0} className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <CardTitle className="!mb-0">Today&apos;s Health Score</CardTitle>
            <button
              type="button"
              onClick={refreshScore}
              disabled={scoring}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-600 transition hover:bg-brand-50 disabled:opacity-50 dark:text-brand-400 dark:hover:bg-brand-950"
            >
              <RefreshCw size={14} className={scoring ? "animate-spin" : ""} />
              {scoring ? "Scoring…" : score ? "Recalculate" : "Calculate"}
            </button>
          </div>
          <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
            <ProgressRing progress={(score?.total_score ?? 0) / 100} size={150} strokeWidth={12}>
              <span className={`text-4xl font-bold ${scoreColor(score?.total_score ?? 0)}`}>
                {score?.total_score ?? "–"}
              </span>
              <span className="text-xs text-zinc-500">
                {score ? scoreLabel(score.total_score) : "Not scored yet"}
              </span>
            </ProgressRing>
            <div className="w-full flex-1 space-y-2.5">
              {pillars.length > 0 ? (
                pillars.map((p) => (
                  <div key={p.label} className="flex items-center gap-3">
                    <span className="w-20 text-xs font-medium text-zinc-500">{p.label}</span>
                    <ProgressBar progress={(p.value ?? 0) / 100} className="flex-1" />
                    <span className="w-8 text-right text-xs font-semibold">{p.value ?? "–"}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-zinc-500">
                  Log some data, then tap Calculate to get your AI score for today.
                </p>
              )}
            </div>
          </div>
          {score?.explanation && (
            <p className="mt-4 rounded-xl bg-zinc-50 p-3 text-sm leading-relaxed text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
              {score.explanation}
            </p>
          )}
        </Card>

        {/* AI recommendations */}
        <Card index={1}>
          <CardTitle>
            <span className="flex items-center gap-1.5">
              <Sparkles size={14} className="text-brand-500" /> AI Recommendations
            </span>
          </CardTitle>
          {score?.recommendations?.length ? (
            <ul className="space-y-2.5">
              {score.recommendations.map((r) => (
                <li key={r} className="flex gap-2 text-sm leading-snug">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  {r}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-500">Recommendations appear after your first score.</p>
          )}
          <p className="mt-4 border-t border-zinc-100 pt-3 text-sm italic text-zinc-500 dark:border-zinc-800">
            “{quoteOfTheDay()}”
          </p>
        </Card>

        {/* Calories */}
        <Card index={2}>
          <CardTitle>Calories</CardTitle>
          <div className="flex items-end justify-between">
            <div>
              <p className="text-3xl font-bold">{caloriesRemaining}</p>
              <p className="text-xs text-zinc-500">kcal remaining</p>
            </div>
            <p className="text-sm text-zinc-500">
              {data.calories} / {profile.daily_calorie_goal}
            </p>
          </div>
          <ProgressBar
            progress={data.calories / profile.daily_calorie_goal}
            className="mt-3"
            colorClass={data.calories > profile.daily_calorie_goal ? "bg-red-500" : "bg-brand-500"}
          />
        </Card>

        {/* Protein */}
        <Card index={3}>
          <CardTitle>Protein</CardTitle>
          <div className="flex items-end justify-between">
            <div>
              <p className="text-3xl font-bold">{Math.round(data.protein)}g</p>
              <p className="text-xs text-zinc-500">of {profile.daily_protein_goal}g goal</p>
            </div>
          </div>
          <ProgressBar progress={data.protein / profile.daily_protein_goal} className="mt-3" colorClass="bg-sky-500" />
        </Card>

        {/* Water */}
        <Card index={4}>
          <div className="flex items-center justify-between">
            <CardTitle className="!mb-0">Water</CardTitle>
            <Link href="/water" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
              Log →
            </Link>
          </div>
          <div className="mt-3 flex items-center gap-4">
            <ProgressRing progress={data.waterMl / profile.daily_water_goal_ml} size={72} strokeWidth={7} colorClass="stroke-sky-500">
              <Droplets size={20} className="text-sky-500" />
            </ProgressRing>
            <div>
              <p className="text-2xl font-bold">{formatMl(data.waterMl)}</p>
              <p className="text-xs text-zinc-500">of {formatMl(profile.daily_water_goal_ml)}</p>
            </div>
          </div>
        </Card>

        {/* Tasks */}
        <Card index={5} className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <CardTitle className="!mb-0">Today&apos;s Tasks</CardTitle>
            <span className="text-xs font-semibold text-zinc-500">
              {tasksDone}/{data.tasks.length} done
            </span>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {data.tasks.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  onClick={() => toggleTask(task)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                    task.completed
                      ? "border-brand-200 bg-brand-50 text-zinc-500 line-through dark:border-brand-900 dark:bg-brand-950"
                      : "border-zinc-200 hover:border-brand-300 dark:border-zinc-700"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[10px] font-bold text-white ${
                      task.completed ? "border-brand-500 bg-brand-500" : "border-zinc-300 dark:border-zinc-600"
                    }`}
                  >
                    {task.completed && "✓"}
                  </span>
                  {task.title}
                </button>
              </li>
            ))}
          </ul>
        </Card>

        {/* Workout + sleep */}
        <Card index={6}>
          <CardTitle>Workout & Sleep</CardTitle>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-orange-50 p-2.5 text-orange-500 dark:bg-orange-950">
                <Dumbbell size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold">
                  {data.workouts.length > 0
                    ? `${data.workouts.length} workout${data.workouts.length > 1 ? "s" : ""} done 💪`
                    : "No workout yet"}
                </p>
                <Link href="/workouts" className="text-xs text-brand-600 hover:underline dark:text-brand-400">
                  {data.workouts.length > 0 ? "View" : "Start one →"}
                </Link>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-500 dark:bg-indigo-950">
                <Moon size={20} />
              </span>
              <div>
                <p className="text-sm font-semibold">
                  {data.sleepHours != null ? `${data.sleepHours}h sleep` : "Sleep not logged"}
                </p>
                <Link href="/tracker" className="text-xs text-brand-600 hover:underline dark:text-brand-400">
                  Log →
                </Link>
              </div>
            </div>
          </div>
        </Card>

        {/* Weight trend */}
        <Card index={7} className="lg:col-span-2">
          <CardTitle>Weight Trend (30 days)</CardTitle>
          {data.weightSeries.length >= 2 ? (
            <WeightTrendChart data={data.weightSeries} />
          ) : (
            <p className="py-8 text-center text-sm text-zinc-500">
              Log your weight on a few days to see your trend.
            </p>
          )}
        </Card>

        {/* Recent meals */}
        <Card index={8}>
          <div className="flex items-center justify-between">
            <CardTitle className="!mb-0">Recent Meals</CardTitle>
            <Link href="/food" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
              All →
            </Link>
          </div>
          {data.meals.length > 0 ? (
            <ul className="mt-3 space-y-2.5">
              {data.meals.slice(0, 4).map((m) => (
                <li key={m.id} className="flex items-center justify-between text-sm">
                  <span className="truncate font-medium">{m.name}</span>
                  <span className="shrink-0 text-zinc-500">{m.calories ?? "?"} kcal</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-zinc-500">No meals logged today.</p>
          )}
        </Card>

        {/* Quick actions */}
        <Card index={9} className="lg:col-span-3">
          <CardTitle>Quick Actions</CardTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link href="/food" className="btn-secondary !justify-start">
              <Camera size={18} /> Snap a meal
            </Link>
            <Link href="/water" className="btn-secondary !justify-start">
              <Droplets size={18} /> Add water
            </Link>
            <Link href="/workouts" className="btn-secondary !justify-start">
              <Dumbbell size={18} /> Log workout
            </Link>
            <Link href="/coach" className="btn-secondary !justify-start">
              <Bot size={18} /> Ask AI Coach
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
