import { format } from "date-fns";

/** Merge conditional class names. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** Today as a `yyyy-MM-dd` date string in the user's local timezone. */
export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function formatDate(date: string | Date, fmt = "d MMM yyyy"): string {
  return format(typeof date === "string" ? new Date(date) : date, fmt);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 0–100 score → semantic color class. */
export function scoreColor(score: number): string {
  if (score >= 80) return "text-brand-500";
  if (score >= 60) return "text-amber-500";
  return "text-red-500";
}

export function scoreLabel(score: number): string {
  if (score >= 90) return "Excellent";
  if (score >= 80) return "Great";
  if (score >= 65) return "Good";
  if (score >= 50) return "Fair";
  return "Needs work";
}

export function formatMl(ml: number): string {
  return ml >= 1000 ? `${(ml / 1000).toFixed(1)}L` : `${ml}ml`;
}

/** XP needed to reach a given level (simple quadratic curve). */
export function xpForLevel(level: number): number {
  return level * level * 100;
}

export function levelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(xp / 100)));
}
