"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { createClient } from "@/lib/supabase/client";
import { dailyLogSchema, type DailyLogInput } from "@/lib/validations";
import type { DailyLog } from "@/lib/types";
import { Card, CardTitle } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

const NUMERIC_FIELDS: Array<{ name: keyof DailyLogInput; label: string; step?: string }> = [
  { name: "weight_kg", label: "Weight (kg)", step: "0.1" },
  { name: "body_fat_pct", label: "Body fat (%)", step: "0.1" },
  { name: "muscle_pct", label: "Muscle (%)", step: "0.1" },
  { name: "sleep_hours", label: "Sleep (hours)", step: "0.1" },
  { name: "steps", label: "Steps" },
  { name: "resting_hr", label: "Resting HR (bpm)" },
  { name: "bp_systolic", label: "BP systolic" },
  { name: "bp_diastolic", label: "BP diastolic" },
  { name: "blood_sugar", label: "Blood sugar (mg/dL)", step: "0.1" },
  { name: "oxygen_pct", label: "Oxygen (%)", step: "0.1" },
  { name: "temperature_c", label: "Temperature (°C)", step: "0.1" },
  { name: "meditation_minutes", label: "Meditation (min)" },
  { name: "alcohol_units", label: "Alcohol (units)", step: "0.1" },
  { name: "cigarettes", label: "Cigarettes" },
];

export default function TrackerPage() {
  const supabase = createClient();
  const [history, setHistory] = useState<DailyLog[]>([]);
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<DailyLogInput>({ resolver: zodResolver(dailyLogSchema) });

  const loadHistory = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("daily_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("logged_at", { ascending: false })
      .limit(14);
    setHistory((data ?? []) as DailyLog[]);
  }, [supabase]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function onSubmit(values: DailyLogInput) {
    setSaved(false);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    // Compute BMI when weight is logged and height is known
    let bmi: number | null = null;
    if (values.weight_kg) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("height_cm")
        .eq("id", user.id)
        .single();
      if (profile?.height_cm) {
        const h = Number(profile.height_cm) / 100;
        bmi = Math.round((Number(values.weight_kg) / (h * h)) * 10) / 10;
      }
      // Keep profile weight current
      await supabase
        .from("profiles")
        .update({ current_weight_kg: values.weight_kg })
        .eq("id", user.id);
    }

    const { error } = await supabase.from("daily_logs").insert({
      user_id: user.id,
      ...values,
      bmi,
    });
    if (!error) {
      setSaved(true);
      reset();
      loadHistory();
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Daily Health Tracker</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Log anything — every entry is kept forever in your history.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle>New entry</CardTitle>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {NUMERIC_FIELDS.map((f) => (
                <div key={f.name}>
                  <label htmlFor={f.name} className="label !text-xs">
                    {f.label}
                  </label>
                  <input
                    id={f.name}
                    type="number"
                    step={f.step ?? "1"}
                    inputMode="decimal"
                    className="input"
                    {...register(f.name)}
                  />
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="supplements" className="label !text-xs">Supplements</label>
                <input id="supplements" className="input" placeholder="e.g. creatine, omega-3" {...register("supplements")} />
              </div>
              <div>
                <label htmlFor="medication" className="label !text-xs">Medication</label>
                <input id="medication" className="input" {...register("medication")} />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm font-medium">
              <input type="checkbox" className="h-4 w-4 rounded accent-brand-500" {...register("vitamins_taken")} />
              Vitamins taken today
            </label>

            <div>
              <label htmlFor="notes" className="label !text-xs">Notes</label>
              <textarea id="notes" rows={2} className="input resize-none" {...register("notes")} />
            </div>

            <div className="flex items-center gap-3">
              <button type="submit" disabled={isSubmitting} className="btn-primary">
                {isSubmitting ? <Spinner className="border-white/40 border-t-white" /> : "Save entry"}
              </button>
              {saved && <span className="text-sm font-medium text-brand-600 dark:text-brand-400">Saved ✓</span>}
            </div>
          </form>
        </Card>

        <Card>
          <CardTitle>Recent entries</CardTitle>
          {history.length === 0 ? (
            <p className="text-sm text-zinc-500">Nothing logged yet.</p>
          ) : (
            <ul className="space-y-3">
              {history.map((log) => (
                <li key={log.id} className="rounded-xl border border-zinc-100 p-3 text-sm dark:border-zinc-800">
                  <p className="mb-1 text-xs font-semibold text-zinc-500">
                    {format(new Date(log.logged_at), "d MMM yyyy, HH:mm")}
                  </p>
                  <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {log.weight_kg != null && <span>⚖️ {log.weight_kg}kg</span>}
                    {log.bmi != null && <span>BMI {log.bmi}</span>}
                    {log.sleep_hours != null && <span>😴 {log.sleep_hours}h</span>}
                    {log.steps != null && <span>👟 {log.steps}</span>}
                    {log.resting_hr != null && <span>❤️ {log.resting_hr}bpm</span>}
                    {log.meditation_minutes != null && <span>🧘 {log.meditation_minutes}min</span>}
                  </p>
                  {log.notes && <p className="mt-1 text-xs italic text-zinc-500">{log.notes}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
