"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Target, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { goalSchema, type GoalInput } from "@/lib/validations";
import { todayISO } from "@/lib/utils";
import type { Goal } from "@/lib/types";
import { Card, CardTitle } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Spinner } from "@/components/ui/Spinner";

const METRIC_META: Record<Goal["metric"], { label: string; unit: string }> = {
  weight: { label: "Weight", unit: "kg" },
  body_fat: { label: "Body fat", unit: "%" },
  muscle: { label: "Muscle", unit: "%" },
  calories: { label: "Daily calories", unit: "kcal" },
  protein: { label: "Daily protein", unit: "g" },
  water: { label: "Daily water", unit: "ml" },
  steps: { label: "Daily steps", unit: "steps" },
  workout_frequency: { label: "Workouts per week", unit: "workouts" },
  sleep: { label: "Sleep", unit: "hours" },
};

/** Live current value per metric, fetched from recent logs. */
async function fetchCurrentValues(
  supabase: ReturnType<typeof createClient>,
  userId: string
): Promise<Partial<Record<Goal["metric"], number>>> {
  const today = todayISO();
  const [logRes, waterRes, mealRes, workoutRes] = await Promise.all([
    supabase
      .from("daily_logs")
      .select("weight_kg, body_fat_pct, muscle_pct, sleep_hours, steps")
      .eq("user_id", userId)
      .order("logged_at", { ascending: false })
      .limit(20),
    supabase.from("water_logs").select("amount_ml").eq("user_id", userId).eq("log_date", today),
    supabase.from("meals").select("calories, protein_g").eq("user_id", userId).eq("log_date", today),
    supabase
      .from("workout_sessions")
      .select("id")
      .eq("user_id", userId)
      .gte("log_date", todayISO().slice(0, 8) + "01"),
  ]);

  const logs = logRes.data ?? [];
  const firstNonNull = (key: "weight_kg" | "body_fat_pct" | "muscle_pct" | "sleep_hours" | "steps") => {
    const row = logs.find((l) => l[key] != null);
    return row ? Number(row[key]) : undefined;
  };

  return {
    weight: firstNonNull("weight_kg"),
    body_fat: firstNonNull("body_fat_pct"),
    muscle: firstNonNull("muscle_pct"),
    sleep: firstNonNull("sleep_hours"),
    steps: firstNonNull("steps"),
    water: (waterRes.data ?? []).reduce((s, w) => s + w.amount_ml, 0),
    calories: (mealRes.data ?? []).reduce((s, m) => s + (m.calories ?? 0), 0),
    protein: (mealRes.data ?? []).reduce((s, m) => s + Number(m.protein_g ?? 0), 0),
    workout_frequency: workoutRes.data?.length ?? 0,
  };
}

function goalProgress(goal: Goal, current: number | undefined): number {
  if (current == null) return 0;
  const start = goal.start_value ?? current;
  // Decreasing goal (e.g. weight loss): progress = distance covered from start
  if (goal.start_value != null && goal.target_value < goal.start_value) {
    const total = start - goal.target_value;
    return total > 0 ? (start - current) / total : 0;
  }
  return goal.target_value > 0 ? current / goal.target_value : 0;
}

export default function GoalsPage() {
  const supabase = createClient();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [current, setCurrent] = useState<Partial<Record<Goal["metric"], number>>>({});

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GoalInput>({
    resolver: zodResolver(goalSchema),
    defaultValues: { metric: "weight", unit: "kg" },
  });

  const metric = watch("metric");
  useEffect(() => {
    setValue("unit", METRIC_META[metric].unit);
  }, [metric, setValue]);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const [{ data }, values] = await Promise.all([
      supabase.from("goals").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
      fetchCurrentValues(supabase, user.id),
    ]);
    setGoals((data ?? []) as Goal[]);
    setCurrent(values);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function onSubmit(values: GoalInput) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("goals").insert({
      user_id: user.id,
      ...values,
      start_value: values.start_value ?? current[values.metric] ?? null,
      deadline: values.deadline || null,
    });
    reset({ metric: "weight", unit: "kg" });
    load();
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Goals</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Set targets and watch your progress bars fill.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardTitle>New goal</CardTitle>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
            <div>
              <label htmlFor="metric" className="label !text-xs">Metric</label>
              <select id="metric" className="input" {...register("metric")}>
                {Object.entries(METRIC_META).map(([value, meta]) => (
                  <option key={value} value={value}>{meta.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="target_value" className="label !text-xs">
                Target ({METRIC_META[metric].unit})
              </label>
              <input id="target_value" type="number" step="0.1" className="input" {...register("target_value")} />
              {errors.target_value && (
                <p className="mt-1 text-xs text-red-500">{errors.target_value.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="deadline" className="label !text-xs">Deadline (optional)</label>
              <input id="deadline" type="date" className="input" {...register("deadline")} />
            </div>
            <input type="hidden" {...register("unit")} />
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
              {isSubmitting ? <Spinner className="border-white/40 border-t-white" /> : "Add goal"}
            </button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {goals.length === 0 ? (
            <Card className="flex flex-col items-center gap-2 py-12 text-zinc-400">
              <Target size={32} />
              <p className="text-sm">No goals yet — set your first target.</p>
            </Card>
          ) : (
            goals.map((goal, i) => {
              const value = current[goal.metric];
              const progress = goalProgress(goal, value);
              const done = goal.achieved || progress >= 1;
              return (
                <Card key={goal.id} index={i}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        {done && <Trophy size={16} className="text-amber-500" />}
                        {METRIC_META[goal.metric].label}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {value != null ? `${Math.round(value * 10) / 10} ${goal.unit}` : "no data yet"} → target{" "}
                        {goal.target_value} {goal.unit}
                        {goal.deadline ? ` · by ${goal.deadline}` : ""}
                      </p>
                    </div>
                    <span className="text-sm font-bold">{Math.min(100, Math.round(progress * 100))}%</span>
                  </div>
                  <ProgressBar
                    progress={progress}
                    className="mt-3"
                    colorClass={done ? "bg-amber-500" : "bg-brand-500"}
                  />
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
