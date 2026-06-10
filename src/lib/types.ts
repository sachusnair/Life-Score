/**
 * Shared domain types mirroring the Supabase schema
 * (supabase/migrations/0001_initial_schema.sql).
 */

export type FitnessGoal =
  | "lose_weight"
  | "maintain"
  | "gain_muscle"
  | "improve_health"
  | "improve_endurance";

export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";

export type Gender = "male" | "female" | "other" | "prefer_not_to_say";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type WorkoutCategory =
  | "chest"
  | "back"
  | "legs"
  | "shoulders"
  | "arms"
  | "cardio"
  | "core";

export interface Profile {
  id: string;
  name: string;
  email: string;
  age: number | null;
  gender: Gender | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  target_weight_kg: number | null;
  fitness_goal: FitnessGoal;
  activity_level: ActivityLevel;
  avatar_url: string | null;
  role: "user" | "admin";
  daily_calorie_goal: number;
  daily_protein_goal: number;
  daily_water_goal_ml: number;
  daily_steps_goal: number;
  sleep_goal_hours: number;
  onboarded: boolean;
  created_at: string;
  updated_at: string;
}

export interface DailyLog {
  id: string;
  user_id: string;
  log_date: string;
  logged_at: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
  muscle_pct: number | null;
  bmi: number | null;
  bp_systolic: number | null;
  bp_diastolic: number | null;
  resting_hr: number | null;
  blood_sugar: number | null;
  oxygen_pct: number | null;
  temperature_c: number | null;
  sleep_hours: number | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  salt_g: number | null;
  meditation_minutes: number | null;
  vitamins_taken: boolean | null;
  supplements: string | null;
  medication: string | null;
  alcohol_units: number | null;
  cigarettes: number | null;
  steps: number | null;
  notes: string | null;
  created_at: string;
}

export interface WaterLog {
  id: string;
  user_id: string;
  amount_ml: number;
  logged_at: string;
  log_date: string;
}

export interface Meal {
  id: string;
  user_id: string;
  name: string;
  meal_type: MealType;
  image_url: string | null;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  portion_size: string | null;
  health_rating: number | null;
  ai_confidence: number | null;
  ai_comments: string | null;
  eaten_at: string;
  log_date: string;
  created_at: string;
}

export interface Exercise {
  id: string;
  name: string;
  category: WorkoutCategory;
  description: string | null;
  is_custom: boolean;
}

export interface WorkoutSession {
  id: string;
  user_id: string;
  name: string;
  category: string | null;
  duration_minutes: number | null;
  calories_burned: number | null;
  notes: string | null;
  performed_at: string;
  log_date: string;
  workout_sets?: WorkoutSet[];
}

export interface WorkoutSet {
  id: string;
  session_id: string;
  user_id: string;
  exercise_id: string | null;
  exercise_name: string;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  rpe: number | null;
  notes: string | null;
  created_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  metric:
    | "weight"
    | "body_fat"
    | "muscle"
    | "calories"
    | "protein"
    | "water"
    | "steps"
    | "workout_frequency"
    | "sleep";
  target_value: number;
  start_value: number | null;
  unit: string;
  deadline: string | null;
  achieved: boolean;
  created_at: string;
}

export interface HealthScore {
  id: string;
  user_id: string;
  score_date: string;
  total_score: number;
  nutrition_score: number | null;
  hydration_score: number | null;
  exercise_score: number | null;
  sleep_score: number | null;
  recovery_score: number | null;
  consistency_score: number | null;
  explanation: string | null;
  recommendations: string[];
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  task_date: string;
  title: string;
  category: string | null;
  completed: boolean;
  completed_at: string | null;
}

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  icon: string | null;
  active: boolean;
}

export interface HabitLog {
  id: string;
  habit_id: string;
  user_id: string;
  log_date: string;
}

export interface AiConversation {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
}

export interface AiMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

/** Result of AI food-photo analysis. */
export interface FoodAnalysis {
  name: string;
  meal_type: MealType;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  portion_size: string;
  health_rating: number;
  confidence: number;
  comments: string;
}

/** Result of AI health-score evaluation. */
export interface HealthScoreResult {
  total_score: number;
  nutrition_score: number;
  hydration_score: number;
  exercise_score: number;
  sleep_score: number;
  recovery_score: number;
  consistency_score: number;
  explanation: string;
  recommendations: string[];
}
