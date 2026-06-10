"use client";

import { useCallback, useEffect, useState } from "react";
import { format, subDays } from "date-fns";
import { Flame, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { todayISO } from "@/lib/utils";
import type { Habit, HabitLog } from "@/lib/types";
import { Card, CardTitle } from "@/components/ui/Card";

const SUGGESTED = [
  { name: "Meditation", icon: "🧘" },
  { name: "Water goal", icon: "💧" },
  { name: "Workout", icon: "💪" },
  { name: "Sleep by 11PM", icon: "😴" },
  { name: "Reading", icon: "📚" },
  { name: "Stretching", icon: "🤸" },
  { name: "Healthy eating", icon: "🥗" },
];

/** Consecutive-day streak ending today (or yesterday if today not yet done). */
function streakFor(habitId: string, logs: HabitLog[]): number {
  const dates = new Set(logs.filter((l) => l.habit_id === habitId).map((l) => l.log_date));
  let streak = 0;
  let cursor = new Date();
  if (!dates.has(format(cursor, "yyyy-MM-dd"))) {
    cursor = subDays(cursor, 1);
  }
  while (dates.has(format(cursor, "yyyy-MM-dd"))) {
    streak += 1;
    cursor = subDays(cursor, 1);
  }
  return streak;
}

export default function HabitsPage() {
  const supabase = createClient();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [newName, setNewName] = useState("");

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const since = format(subDays(new Date(), 90), "yyyy-MM-dd");
    const [habitRes, logRes] = await Promise.all([
      supabase.from("habits").select("*").eq("user_id", user.id).eq("active", true).order("created_at"),
      supabase.from("habit_logs").select("*").eq("user_id", user.id).gte("log_date", since),
    ]);
    setHabits((habitRes.data ?? []) as Habit[]);
    setLogs((logRes.data ?? []) as HabitLog[]);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function addHabit(name: string, icon?: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from("habits").insert({ user_id: user.id, name: trimmed, icon: icon ?? "✅" });
    setNewName("");
    load();
  }

  async function toggleToday(habit: Habit) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const today = todayISO();
    const existing = logs.find((l) => l.habit_id === habit.id && l.log_date === today);
    if (existing) {
      await supabase.from("habit_logs").delete().eq("id", existing.id);
    } else {
      await supabase.from("habit_logs").insert({ habit_id: habit.id, user_id: user.id, log_date: today });
    }
    load();
  }

  const today = todayISO();
  const last7 = Array.from({ length: 7 }, (_, i) => format(subDays(new Date(), 6 - i), "yyyy-MM-dd"));
  const existingNames = new Set(habits.map((h) => h.name));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Habit Tracker</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Build streaks — consistency beats intensity.
        </p>
      </header>

      <Card>
        <CardTitle>Add a habit</CardTitle>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED.filter((s) => !existingNames.has(s.name)).map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => addHabit(s.name, s.icon)}
              className="rounded-xl bg-zinc-100 px-3.5 py-2 text-sm font-medium transition hover:bg-brand-50 hover:text-brand-700 dark:bg-zinc-800 dark:hover:bg-brand-950"
            >
              {s.icon} {s.name}
            </button>
          ))}
        </div>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addHabit(newName);
          }}
        >
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Custom habit…"
            aria-label="Custom habit name"
            className="input flex-1"
          />
          <button type="submit" className="btn-primary !px-4" aria-label="Add habit">
            <Plus size={18} />
          </button>
        </form>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {habits.map((habit, i) => {
          const doneToday = logs.some((l) => l.habit_id === habit.id && l.log_date === today);
          const streak = streakFor(habit.id, logs);
          return (
            <Card key={habit.id} index={i}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{habit.icon ?? "✅"}</span>
                  <div>
                    <p className="text-sm font-semibold">{habit.name}</p>
                    <p className="flex items-center gap-1 text-xs text-zinc-500">
                      <Flame size={13} className={streak > 0 ? "text-orange-500" : ""} />
                      {streak} day streak
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleToday(habit)}
                  aria-pressed={doneToday}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold transition active:scale-95 ${
                    doneToday
                      ? "bg-brand-500 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {doneToday ? "Done ✓" : "Mark done"}
                </button>
              </div>
              <div className="mt-4 flex gap-1.5" aria-label="Last 7 days">
                {last7.map((d) => {
                  const done = logs.some((l) => l.habit_id === habit.id && l.log_date === d);
                  return (
                    <span
                      key={d}
                      title={d}
                      className={`h-7 flex-1 rounded-md ${
                        done ? "bg-brand-500" : "bg-zinc-100 dark:bg-zinc-800"
                      }`}
                    />
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
