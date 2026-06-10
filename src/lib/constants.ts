import type { WorkoutCategory } from "./types";

export const APP_NAME = "LifeScore";
export const APP_TAGLINE = "Track. Improve. Transform.";

export const WATER_QUICK_AMOUNTS = [250, 500, 750, 1000] as const;

export const WORKOUT_CATEGORIES: Array<{
  id: WorkoutCategory;
  label: string;
  emoji: string;
}> = [
  { id: "chest", label: "Chest", emoji: "🏋️" },
  { id: "back", label: "Back", emoji: "🧗" },
  { id: "legs", label: "Legs", emoji: "🦵" },
  { id: "shoulders", label: "Shoulders", emoji: "💪" },
  { id: "arms", label: "Arms", emoji: "💪" },
  { id: "cardio", label: "Cardio", emoji: "🏃" },
  { id: "core", label: "Core", emoji: "🧘" },
];

/** Default daily tasks generated for every user each day. */
export const DEFAULT_DAILY_TASKS: Array<{ title: string; category: string }> = [
  { title: "Drink your water goal", category: "hydration" },
  { title: "Walk 10,000 steps", category: "activity" },
  { title: "Hit your protein goal", category: "nutrition" },
  { title: "Complete a workout", category: "exercise" },
  { title: "Stretch for 10 minutes", category: "recovery" },
  { title: "Meditate for 5 minutes", category: "mindfulness" },
  { title: "Take your vitamins", category: "supplements" },
  { title: "Sleep before 11 PM", category: "sleep" },
];

export const MOTIVATIONAL_QUOTES = [
  "Small steps every day add up to big results.",
  "Your body can stand almost anything. It's your mind you have to convince.",
  "Discipline is choosing what you want most over what you want now.",
  "The only bad workout is the one that didn't happen.",
  "Take care of your body. It's the only place you have to live.",
  "Progress, not perfection.",
  "You don't have to be extreme, just consistent.",
  "Strive for progress you can measure and habits you can keep.",
];

/** Stable quote of the day. */
export function quoteOfTheDay(): string {
  const day = Math.floor(Date.now() / 86_400_000);
  return MOTIVATIONAL_QUOTES[day % MOTIVATIONAL_QUOTES.length];
}
