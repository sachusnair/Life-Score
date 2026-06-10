import { clamp } from "./utils";
import type { HealthScoreResult, Profile } from "./types";

export interface DaySnapshot {
  calories: number;
  protein_g: number;
  water_ml: number;
  sleep_hours: number | null;
  steps: number | null;
  workout_count: number;
  meditation_minutes: number;
  resting_hr: number | null;
  tasks_completed: number;
  tasks_total: number;
  days_logged_last_7: number;
}

/**
 * Deterministic baseline health score. Used as a fallback when the AI
 * provider is unavailable, and supplied to the AI as grounding so the
 * model's evaluation stays anchored to real numbers.
 */
export function computeBaselineScore(
  snapshot: DaySnapshot,
  profile: Pick<
    Profile,
    "daily_calorie_goal" | "daily_protein_goal" | "daily_water_goal_ml" | "daily_steps_goal" | "sleep_goal_hours"
  >
): HealthScoreResult {
  const ratio = (value: number, goal: number) =>
    goal > 0 ? clamp(value / goal, 0, 1) : 0;

  // Nutrition: closeness to calorie goal (over and under both penalized) + protein
  const calRatio = ratio(snapshot.calories, profile.daily_calorie_goal);
  const calScore = snapshot.calories === 0 ? 20 : 100 - Math.abs(1 - snapshot.calories / profile.daily_calorie_goal) * 100;
  const proteinScore = ratio(snapshot.protein_g, profile.daily_protein_goal) * 100;
  const nutrition = clamp(Math.round(calScore * 0.5 + proteinScore * 0.5), 0, 100);

  const hydration = Math.round(ratio(snapshot.water_ml, profile.daily_water_goal_ml) * 100);

  const stepsScore = snapshot.steps ? ratio(snapshot.steps, profile.daily_steps_goal) * 100 : 30;
  const workoutScore = snapshot.workout_count > 0 ? 100 : 40;
  const exercise = clamp(Math.round(stepsScore * 0.4 + workoutScore * 0.6), 0, 100);

  const sleep =
    snapshot.sleep_hours == null
      ? 40
      : clamp(Math.round((snapshot.sleep_hours / profile.sleep_goal_hours) * 100), 0, 100);

  const recoveryBase = snapshot.meditation_minutes > 0 ? 85 : 60;
  const hrBonus = snapshot.resting_hr != null && snapshot.resting_hr < 65 ? 10 : 0;
  const recovery = clamp(recoveryBase + hrBonus, 0, 100);

  const taskScore =
    snapshot.tasks_total > 0 ? (snapshot.tasks_completed / snapshot.tasks_total) * 100 : 50;
  const streakScore = (snapshot.days_logged_last_7 / 7) * 100;
  const consistency = clamp(Math.round(taskScore * 0.5 + streakScore * 0.5), 0, 100);

  const total = Math.round(
    nutrition * 0.25 +
      hydration * 0.15 +
      exercise * 0.25 +
      sleep * 0.15 +
      recovery * 0.1 +
      consistency * 0.1
  );

  const recommendations: string[] = [];
  if (hydration < 80)
    recommendations.push(
      `Drink another ${Math.max(0.25, Math.round(((profile.daily_water_goal_ml - snapshot.water_ml) / 250)) * 0.25).toFixed(2).replace(/\.?0+$/, "")}L of water`
    );
  if (proteinScore < 80) recommendations.push("Increase protein intake to hit your daily goal");
  if (sleep < 80) recommendations.push("Aim to sleep 30 minutes earlier tonight");
  if (snapshot.workout_count === 0) recommendations.push("Fit in a workout or a brisk walk today");
  if (recommendations.length === 0) recommendations.push("Great day — keep the streak going!");

  return {
    total_score: clamp(total, 0, 100),
    nutrition_score: nutrition,
    hydration_score: hydration,
    exercise_score: exercise,
    sleep_score: sleep,
    recovery_score: recovery,
    consistency_score: consistency,
    explanation: `Baseline score from today's logs: ${snapshot.calories} kcal, ${snapshot.protein_g}g protein, ${(snapshot.water_ml / 1000).toFixed(1)}L water, ${snapshot.workout_count} workout(s), ${snapshot.sleep_hours ?? "no"} h sleep logged. Calorie goal adherence ${(calRatio * 100).toFixed(0)}%.`,
    recommendations: recommendations.slice(0, 4),
  };
}
