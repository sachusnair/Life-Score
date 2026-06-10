"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { Bot, Dumbbell, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { WORKOUT_CATEGORIES } from "@/lib/constants";
import type { Exercise, WorkoutSession } from "@/lib/types";
import type { WorkoutCoachResult } from "@/app/api/ai/workout-coach/route";
import { Card, CardTitle } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

interface DraftSet {
  exercise_name: string;
  weight_kg: string;
  reps: string;
  rpe: string;
}

const EMPTY_SET: DraftSet = { exercise_name: "", weight_kg: "", reps: "", rpe: "" };

export default function WorkoutsPage() {
  const supabase = createClient();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [category, setCategory] = useState<string>("chest");
  const [sessionName, setSessionName] = useState("");
  const [duration, setDuration] = useState("");
  const [sets, setSets] = useState<DraftSet[]>([{ ...EMPTY_SET }]);
  const [saving, setSaving] = useState(false);
  const [coach, setCoach] = useState<WorkoutCoachResult | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const [exRes, sessRes] = await Promise.all([
      supabase.from("exercises").select("*").order("name"),
      supabase
        .from("workout_sessions")
        .select("*, workout_sets(*)")
        .eq("user_id", user.id)
        .order("performed_at", { ascending: false })
        .limit(10),
    ]);
    setExercises((exRes.data ?? []) as Exercise[]);
    setSessions((sessRes.data ?? []) as WorkoutSession[]);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const categoryExercises = exercises.filter((e) => e.category === category);

  function updateSet(i: number, patch: Partial<DraftSet>) {
    setSets((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }

  async function saveWorkout() {
    const validSets = sets.filter((s) => s.exercise_name);
    if (validSets.length === 0) return;
    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: session, error } = await supabase
        .from("workout_sessions")
        .insert({
          user_id: user.id,
          name: sessionName || `${WORKOUT_CATEGORIES.find((c) => c.id === category)?.label ?? "Gym"} day`,
          category,
          duration_minutes: duration ? parseInt(duration, 10) : null,
        })
        .select("id")
        .single();
      if (error || !session) return;

      await supabase.from("workout_sets").insert(
        validSets.map((s, i) => ({
          session_id: session.id,
          user_id: user.id,
          exercise_id: exercises.find((e) => e.name === s.exercise_name)?.id ?? null,
          exercise_name: s.exercise_name,
          set_number: i + 1,
          weight_kg: s.weight_kg ? parseFloat(s.weight_kg) : null,
          reps: s.reps ? parseInt(s.reps, 10) : null,
          rpe: s.rpe ? parseFloat(s.rpe) : null,
        }))
      );

      setSessionName("");
      setDuration("");
      setSets([{ ...EMPTY_SET }]);
      load();
    } finally {
      setSaving(false);
    }
  }

  async function askCoach() {
    setCoachLoading(true);
    setCoachError(null);
    try {
      const res = await fetch("/api/ai/workout-coach", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setCoachError(json.error ?? "Coach unavailable.");
        return;
      }
      setCoach(json as WorkoutCoachResult);
    } catch {
      setCoachError("Network error. Try again.");
    } finally {
      setCoachLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Workouts</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Log your training and let the AI coach progress you.
          </p>
        </div>
        <button type="button" onClick={askCoach} disabled={coachLoading} className="btn-primary">
          {coachLoading ? <Spinner className="border-white/40 border-t-white" /> : <Bot size={18} />}
          AI Workout Coach
        </button>
      </header>

      {coachError && (
        <p role="alert" className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
          {coachError}
        </p>
      )}

      {coach && (
        <Card className="border border-brand-100 dark:border-brand-900">
          <CardTitle>
            <span className="flex items-center gap-1.5">
              <Bot size={14} className="text-brand-500" /> Coach Recommendations
            </span>
          </CardTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {coach.recommendations.map((r) => (
              <div key={r.exercise} className="rounded-xl bg-zinc-50 p-3.5 dark:bg-zinc-900">
                <p className="text-sm font-semibold">{r.exercise}</p>
                <p className="mt-1 text-xs text-zinc-500">
                  Last: {r.last} → <span className="font-semibold text-brand-600 dark:text-brand-400">{r.suggestion}</span>
                </p>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{r.reason}</p>
              </div>
            ))}
          </div>
          {coach.plateau_warnings.length > 0 && (
            <p className="mt-3 text-sm text-amber-600 dark:text-amber-400">
              ⚠️ Plateau detected: {coach.plateau_warnings.join(", ")}
            </p>
          )}
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            <strong>Recovery:</strong> {coach.recovery_advice}
          </p>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            <strong>Today&apos;s plan:</strong> {coach.todays_plan}
          </p>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>Log a workout</CardTitle>

          <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1">
            {WORKOUT_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  category === c.id
                    ? "bg-brand-500 text-white"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                }`}
              >
                {c.emoji} {c.label}
              </button>
            ))}
          </div>

          <div className="mb-3 grid grid-cols-2 gap-3">
            <input
              value={sessionName}
              onChange={(e) => setSessionName(e.target.value)}
              placeholder="Workout name (optional)"
              aria-label="Workout name"
              className="input"
            />
            <input
              type="number"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="Duration (min)"
              aria-label="Duration in minutes"
              className="input"
            />
          </div>

          <div className="space-y-2.5">
            {sets.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <select
                  value={s.exercise_name}
                  onChange={(e) => updateSet(i, { exercise_name: e.target.value })}
                  aria-label={`Exercise for set ${i + 1}`}
                  className="input flex-1"
                >
                  <option value="">Exercise…</option>
                  {categoryExercises.map((e) => (
                    <option key={e.id} value={e.name}>
                      {e.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.5"
                  value={s.weight_kg}
                  onChange={(e) => updateSet(i, { weight_kg: e.target.value })}
                  placeholder="kg"
                  aria-label="Weight in kg"
                  className="input !w-20"
                />
                <input
                  type="number"
                  value={s.reps}
                  onChange={(e) => updateSet(i, { reps: e.target.value })}
                  placeholder="reps"
                  aria-label="Reps"
                  className="input !w-20"
                />
                <input
                  type="number"
                  step="0.5"
                  value={s.rpe}
                  onChange={(e) => updateSet(i, { rpe: e.target.value })}
                  placeholder="RPE"
                  aria-label="RPE"
                  className="input !w-20"
                />
                <button
                  type="button"
                  onClick={() => setSets((prev) => prev.filter((_, idx) => idx !== i))}
                  disabled={sets.length === 1}
                  aria-label={`Remove set ${i + 1}`}
                  className="rounded-lg p-2 text-zinc-400 hover:text-red-500 disabled:opacity-30"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setSets((prev) => [...prev, { ...prev[prev.length - 1] }])}
              className="btn-secondary"
            >
              <Plus size={16} /> Add set
            </button>
            <button type="button" onClick={saveWorkout} disabled={saving} className="btn-primary flex-1">
              {saving ? <Spinner className="border-white/40 border-t-white" /> : "Save workout"}
            </button>
          </div>
        </Card>

        <Card>
          <CardTitle>Recent sessions</CardTitle>
          {sessions.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-zinc-400">
              <Dumbbell size={32} />
              <p className="text-sm">No workouts yet — log your first one!</p>
            </div>
          ) : (
            <ul className="max-h-[30rem] space-y-3 overflow-y-auto pr-1">
              {sessions.map((session) => (
                <li key={session.id} className="rounded-xl border border-zinc-100 p-3.5 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">{session.name}</p>
                    <p className="text-xs text-zinc-500">
                      {format(new Date(session.performed_at), "d MMM")}
                      {session.duration_minutes ? ` · ${session.duration_minutes}min` : ""}
                    </p>
                  </div>
                  {session.workout_sets && session.workout_sets.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {session.workout_sets.map((set) => (
                        <li key={set.id} className="text-xs text-zinc-600 dark:text-zinc-400">
                          {set.exercise_name}: {set.weight_kg ?? 0}kg × {set.reps ?? 0}
                          {set.rpe ? ` @RPE ${set.rpe}` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
