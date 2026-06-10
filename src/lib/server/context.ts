import type { SupabaseClient } from "@supabase/supabase-js";
import { format, subDays } from "date-fns";
import type { DaySnapshot } from "@/lib/health-score";
import type { Profile } from "@/lib/types";

/** Aggregate today's logs into the snapshot used for health scoring. */
export async function getDaySnapshot(
  supabase: SupabaseClient,
  userId: string,
  date: string
): Promise<DaySnapshot> {
  const weekAgo = format(subDays(new Date(date), 6), "yyyy-MM-dd");

  const [meals, water, logs, workouts, tasks, recentLogs] = await Promise.all([
    supabase
      .from("meals")
      .select("calories, protein_g")
      .eq("user_id", userId)
      .eq("log_date", date),
    supabase
      .from("water_logs")
      .select("amount_ml")
      .eq("user_id", userId)
      .eq("log_date", date),
    supabase
      .from("daily_logs")
      .select("sleep_hours, steps, meditation_minutes, resting_hr, calories, protein_g")
      .eq("user_id", userId)
      .eq("log_date", date)
      .order("logged_at", { ascending: false }),
    supabase
      .from("workout_sessions")
      .select("id")
      .eq("user_id", userId)
      .eq("log_date", date),
    supabase
      .from("tasks")
      .select("completed")
      .eq("user_id", userId)
      .eq("task_date", date),
    supabase
      .from("daily_logs")
      .select("log_date")
      .eq("user_id", userId)
      .gte("log_date", weekAgo)
      .lte("log_date", date),
  ]);

  const mealCalories = (meals.data ?? []).reduce((s, m) => s + (m.calories ?? 0), 0);
  const mealProtein = (meals.data ?? []).reduce((s, m) => s + Number(m.protein_g ?? 0), 0);
  const manual = logs.data ?? [];
  const manualCalories = manual.reduce((s, l) => s + (l.calories ?? 0), 0);
  const manualProtein = manual.reduce((s, l) => s + Number(l.protein_g ?? 0), 0);

  const latest = <K extends keyof (typeof manual)[number]>(key: K) =>
    manual.find((l) => l[key] != null)?.[key] ?? null;

  return {
    calories: mealCalories + manualCalories,
    protein_g: mealProtein + manualProtein,
    water_ml: (water.data ?? []).reduce((s, w) => s + w.amount_ml, 0),
    sleep_hours: latest("sleep_hours") as number | null,
    steps: latest("steps") as number | null,
    workout_count: workouts.data?.length ?? 0,
    meditation_minutes: manual.reduce((s, l) => s + (l.meditation_minutes ?? 0), 0),
    resting_hr: latest("resting_hr") as number | null,
    tasks_completed: (tasks.data ?? []).filter((t) => t.completed).length,
    tasks_total: tasks.data?.length ?? 0,
    days_logged_last_7: new Set((recentLogs.data ?? []).map((l) => l.log_date)).size,
  };
}

/** Build a plain-text summary of the user's recent data for AI prompts. */
export async function buildUserContext(
  supabase: SupabaseClient,
  userId: string
): Promise<string> {
  const today = format(new Date(), "yyyy-MM-dd");
  const monthAgo = format(subDays(new Date(), 30), "yyyy-MM-dd");

  const [profileRes, scoresRes, logsRes, mealsRes, setsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    supabase
      .from("health_scores")
      .select("score_date, total_score, nutrition_score, hydration_score, exercise_score, sleep_score")
      .eq("user_id", userId)
      .order("score_date", { ascending: false })
      .limit(14),
    supabase
      .from("daily_logs")
      .select("log_date, weight_kg, sleep_hours, steps")
      .eq("user_id", userId)
      .gte("log_date", monthAgo)
      .order("log_date", { ascending: false })
      .limit(30),
    supabase
      .from("meals")
      .select("log_date, name, calories, protein_g, health_rating")
      .eq("user_id", userId)
      .order("eaten_at", { ascending: false })
      .limit(15),
    supabase
      .from("workout_sets")
      .select("exercise_name, weight_kg, reps, rpe, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);

  const p = profileRes.data as Profile | null;
  const snapshot = await getDaySnapshot(supabase, userId, today);

  const lines: string[] = [];
  if (p) {
    lines.push(
      `Profile: ${p.name}, age ${p.age ?? "?"}, ${p.gender ?? "?"}, height ${p.height_cm ?? "?"}cm, weight ${p.current_weight_kg ?? "?"}kg (target ${p.target_weight_kg ?? "?"}kg), goal: ${p.fitness_goal}, activity: ${p.activity_level}.`,
      `Daily goals: ${p.daily_calorie_goal} kcal, ${p.daily_protein_goal}g protein, ${p.daily_water_goal_ml}ml water, ${p.daily_steps_goal} steps, ${p.sleep_goal_hours}h sleep.`
    );
  }
  lines.push(
    `Today (${today}): ${snapshot.calories} kcal, ${snapshot.protein_g.toFixed(0)}g protein, ${snapshot.water_ml}ml water, ${snapshot.workout_count} workout(s), sleep ${snapshot.sleep_hours ?? "not logged"}h, steps ${snapshot.steps ?? "not logged"}, tasks ${snapshot.tasks_completed}/${snapshot.tasks_total}.`
  );

  const scores = scoresRes.data ?? [];
  if (scores.length) {
    lines.push(
      "Recent health scores: " +
        scores.map((s) => `${s.score_date}: ${s.total_score}`).join(", ")
    );
  }
  const logs = logsRes.data ?? [];
  if (logs.length) {
    lines.push(
      "Recent body logs: " +
        logs
          .slice(0, 10)
          .map((l) => `${l.log_date} weight ${l.weight_kg ?? "-"}kg sleep ${l.sleep_hours ?? "-"}h steps ${l.steps ?? "-"}`)
          .join("; ")
    );
  }
  const meals = mealsRes.data ?? [];
  if (meals.length) {
    lines.push(
      "Recent meals: " +
        meals
          .map((m) => `${m.log_date} ${m.name} (${m.calories ?? "?"} kcal, ${m.protein_g ?? "?"}g protein, rating ${m.health_rating ?? "?"}/10)`)
          .join("; ")
    );
  }
  const sets = setsRes.data ?? [];
  if (sets.length) {
    lines.push(
      "Recent workout sets: " +
        sets
          .map((s) => `${s.exercise_name} ${s.weight_kg ?? 0}kg x ${s.reps ?? 0}${s.rpe ? ` @RPE${s.rpe}` : ""}`)
          .join("; ")
    );
  }

  return lines.join("\n");
}
