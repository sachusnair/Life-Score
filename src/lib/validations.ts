import { z } from "zod";

export const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export const onboardingSchema = z.object({
  age: z.coerce.number().int().min(10).max(120),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]),
  height_cm: z.coerce.number().min(50).max(300),
  current_weight_kg: z.coerce.number().min(20).max(500),
  target_weight_kg: z.coerce.number().min(20).max(500),
  fitness_goal: z.enum([
    "lose_weight",
    "maintain",
    "gain_muscle",
    "improve_health",
    "improve_endurance",
  ]),
  activity_level: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
});

const optionalNumber = z
  .union([z.coerce.number(), z.literal("")])
  .transform((v) => (v === "" || Number.isNaN(v) ? null : v))
  .nullable()
  .optional();

export const dailyLogSchema = z.object({
  weight_kg: optionalNumber,
  body_fat_pct: optionalNumber,
  muscle_pct: optionalNumber,
  bp_systolic: optionalNumber,
  bp_diastolic: optionalNumber,
  resting_hr: optionalNumber,
  blood_sugar: optionalNumber,
  oxygen_pct: optionalNumber,
  temperature_c: optionalNumber,
  sleep_hours: optionalNumber,
  steps: optionalNumber,
  meditation_minutes: optionalNumber,
  alcohol_units: optionalNumber,
  cigarettes: optionalNumber,
  vitamins_taken: z.boolean().optional(),
  supplements: z.string().optional(),
  medication: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

export const workoutSetSchema = z.object({
  exercise_name: z.string().min(1, "Exercise is required"),
  weight_kg: optionalNumber,
  reps: optionalNumber,
  rpe: optionalNumber,
});

export const workoutSessionSchema = z.object({
  name: z.string().min(1, "Name your workout"),
  category: z.string().optional(),
  duration_minutes: optionalNumber,
  calories_burned: optionalNumber,
  notes: z.string().max(2000).optional(),
});

export const goalSchema = z.object({
  metric: z.enum([
    "weight",
    "body_fat",
    "muscle",
    "calories",
    "protein",
    "water",
    "steps",
    "workout_frequency",
    "sleep",
  ]),
  target_value: z.coerce.number().positive("Target must be positive"),
  start_value: optionalNumber,
  unit: z.string().min(1),
  deadline: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type DailyLogInput = z.infer<typeof dailyLogSchema>;
export type GoalInput = z.infer<typeof goalSchema>;
