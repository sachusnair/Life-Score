import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAiProvider } from "@/lib/ai";
import { healthScorePrompt } from "@/lib/ai/prompts";
import { computeBaselineScore } from "@/lib/health-score";
import { getDaySnapshot } from "@/lib/server/context";
import { todayISO } from "@/lib/utils";
import type { HealthScoreResult, Profile } from "@/lib/types";

/**
 * POST /api/ai/health-score
 * Computes (or recomputes) today's health score: deterministic baseline,
 * refined by the AI provider when configured, then persisted.
 */
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();
  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const date = todayISO();
  const snapshot = await getDaySnapshot(supabase, user.id, date);
  const baseline = computeBaselineScore(snapshot, profile);

  let result: HealthScoreResult = baseline;
  if (process.env.OPENAI_API_KEY) {
    try {
      const ai = getAiProvider();
      const context = [
        `Daily goals: ${profile.daily_calorie_goal} kcal, ${profile.daily_protein_goal}g protein, ${profile.daily_water_goal_ml}ml water, ${profile.daily_steps_goal} steps, ${profile.sleep_goal_hours}h sleep.`,
        `Fitness goal: ${profile.fitness_goal}. Activity level: ${profile.activity_level}.`,
        `Today's data: ${JSON.stringify(snapshot)}`,
        `Deterministic baseline evaluation: ${JSON.stringify(baseline)}`,
      ].join("\n");

      const aiResult = await ai.chatJson<HealthScoreResult>([
        { role: "user", content: healthScorePrompt(context) },
      ]);
      if (typeof aiResult.total_score === "number") {
        result = aiResult;
      }
    } catch (err) {
      console.error("AI health score failed, using baseline:", err);
    }
  }

  const { data: saved, error } = await supabase
    .from("health_scores")
    .upsert(
      {
        user_id: user.id,
        score_date: date,
        total_score: Math.round(result.total_score),
        nutrition_score: Math.round(result.nutrition_score),
        hydration_score: Math.round(result.hydration_score),
        exercise_score: Math.round(result.exercise_score),
        sleep_score: Math.round(result.sleep_score),
        recovery_score: Math.round(result.recovery_score),
        consistency_score: Math.round(result.consistency_score),
        explanation: result.explanation,
        recommendations: result.recommendations,
      },
      { onConflict: "user_id,score_date" }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json(saved);
}
