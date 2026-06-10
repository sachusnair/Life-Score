import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAiProvider } from "@/lib/ai";
import { workoutCoachPrompt } from "@/lib/ai/prompts";

export const maxDuration = 60;

export interface WorkoutCoachResult {
  recommendations: Array<{
    exercise: string;
    last: string;
    suggestion: string;
    reason: string;
  }>;
  plateau_warnings: string[];
  recovery_advice: string;
  todays_plan: string;
}

/**
 * POST /api/ai/workout-coach
 * Analyzes recent training history and returns progressive-overload
 * suggestions, plateau warnings and recovery advice.
 */
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "AI provider not configured. Set OPENAI_API_KEY." },
      { status: 503 }
    );
  }

  const { data: sets } = await supabase
    .from("workout_sets")
    .select("exercise_name, weight_kg, reps, rpe, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(120);

  if (!sets || sets.length === 0) {
    return NextResponse.json(
      { error: "Log a few workouts first so the coach has data to analyze." },
      { status: 422 }
    );
  }

  const context = sets
    .map(
      (s) =>
        `${s.created_at.slice(0, 10)} ${s.exercise_name}: ${s.weight_kg ?? 0}kg x ${s.reps ?? 0}${s.rpe ? ` @RPE${s.rpe}` : ""}`
    )
    .join("\n");

  try {
    const ai = getAiProvider();
    const result = await ai.chatJson<WorkoutCoachResult>([
      { role: "user", content: workoutCoachPrompt(context) },
    ]);
    return NextResponse.json(result);
  } catch (err) {
    console.error("Workout coach failed:", err);
    return NextResponse.json({ error: "Coach unavailable. Try again." }, { status: 502 });
  }
}
