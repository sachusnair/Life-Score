"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@/lib/supabase/client";
import { onboardingSchema, type OnboardingInput } from "@/lib/validations";
import { Spinner } from "@/components/ui/Spinner";
import { Card } from "@/components/ui/Card";

const GOALS = [
  { value: "lose_weight", label: "Lose weight" },
  { value: "maintain", label: "Maintain" },
  { value: "gain_muscle", label: "Gain muscle" },
  { value: "improve_health", label: "Improve health" },
  { value: "improve_endurance", label: "Improve endurance" },
] as const;

const ACTIVITY = [
  { value: "sedentary", label: "Sedentary (desk job, little exercise)" },
  { value: "light", label: "Light (1–2 workouts/week)" },
  { value: "moderate", label: "Moderate (3–4 workouts/week)" },
  { value: "active", label: "Active (5–6 workouts/week)" },
  { value: "very_active", label: "Very active (daily training)" },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { gender: "prefer_not_to_say", fitness_goal: "improve_health", activity_level: "moderate" },
  });

  async function onSubmit(values: OnboardingInput) {
    setServerError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }

    // Sensible default targets derived from body data (Mifflin-St Jeor-ish)
    const bmr =
      10 * values.current_weight_kg + 6.25 * values.height_cm - 5 * values.age;
    const activityFactor = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 }[
      values.activity_level
    ];
    const goalAdjust = { lose_weight: -400, maintain: 0, gain_muscle: 300, improve_health: 0, improve_endurance: 100 }[
      values.fitness_goal
    ];
    const calorieGoal = Math.max(1200, Math.round(bmr * activityFactor + goalAdjust));
    const proteinGoal = Math.round(values.current_weight_kg * 1.8);

    const { error } = await supabase
      .from("profiles")
      .update({
        ...values,
        daily_calorie_goal: calorieGoal,
        daily_protein_goal: proteinGoal,
        onboarded: true,
      })
      .eq("id", user.id);

    if (error) {
      setServerError(error.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-1 text-2xl font-bold">Tell us about yourself</h1>
      <p className="mb-6 text-sm text-zinc-500 dark:text-zinc-400">
        We use this to personalize your goals and AI Health Score.
      </p>

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="age" className="label">Age</label>
              <input id="age" type="number" className="input" {...register("age")} />
              {errors.age && <p className="mt-1 text-xs text-red-500">{errors.age.message}</p>}
            </div>
            <div>
              <label htmlFor="gender" className="label">Gender</label>
              <select id="gender" className="input" {...register("gender")}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
            <div>
              <label htmlFor="height_cm" className="label">Height (cm)</label>
              <input id="height_cm" type="number" step="0.1" className="input" {...register("height_cm")} />
              {errors.height_cm && <p className="mt-1 text-xs text-red-500">{errors.height_cm.message}</p>}
            </div>
            <div>
              <label htmlFor="current_weight_kg" className="label">Current weight (kg)</label>
              <input id="current_weight_kg" type="number" step="0.1" className="input" {...register("current_weight_kg")} />
              {errors.current_weight_kg && (
                <p className="mt-1 text-xs text-red-500">{errors.current_weight_kg.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="target_weight_kg" className="label">Target weight (kg)</label>
              <input id="target_weight_kg" type="number" step="0.1" className="input" {...register("target_weight_kg")} />
              {errors.target_weight_kg && (
                <p className="mt-1 text-xs text-red-500">{errors.target_weight_kg.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="fitness_goal" className="label">Fitness goal</label>
              <select id="fitness_goal" className="input" {...register("fitness_goal")}>
                {GOALS.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="activity_level" className="label">Activity level</label>
            <select id="activity_level" className="input" {...register("activity_level")}>
              {ACTIVITY.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </select>
          </div>

          {serverError && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400">
              {serverError}
            </p>
          )}

          <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
            {isSubmitting ? <Spinner className="border-white/40 border-t-white" /> : "Finish setup"}
          </button>
        </form>
      </Card>
    </div>
  );
}
