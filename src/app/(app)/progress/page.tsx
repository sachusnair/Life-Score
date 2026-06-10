"use client";

import { useCallback, useEffect, useState } from "react";
import { format, subDays } from "date-fns";
import { createClient } from "@/lib/supabase/client";
import { Card, CardTitle } from "@/components/ui/Card";
import { PageSpinner } from "@/components/ui/Spinner";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const RANGES = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "1Y", days: 365 },
  { label: "All", days: 3650 },
] as const;

interface SeriesPoint {
  date: string;
  [key: string]: string | number | null;
}

const tooltipStyle = { borderRadius: 12, border: "1px solid rgba(0,0,0,0.08)" };
const dateTick = (d: string) => format(new Date(d), "d MMM");

export default function ProgressPage() {
  const supabase = createClient();
  const [days, setDays] = useState<number>(30);
  const [loading, setLoading] = useState(true);
  const [scores, setScores] = useState<SeriesPoint[]>([]);
  const [body, setBody] = useState<SeriesPoint[]>([]);
  const [nutrition, setNutrition] = useState<SeriesPoint[]>([]);
  const [volume, setVolume] = useState<SeriesPoint[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const since = format(subDays(new Date(), days), "yyyy-MM-dd");

    const [scoreRes, logRes, mealRes, setRes, waterRes] = await Promise.all([
      supabase
        .from("health_scores")
        .select("score_date, total_score")
        .eq("user_id", user.id)
        .gte("score_date", since)
        .order("score_date"),
      supabase
        .from("daily_logs")
        .select("log_date, weight_kg, body_fat_pct, muscle_pct")
        .eq("user_id", user.id)
        .gte("log_date", since)
        .order("log_date"),
      supabase
        .from("meals")
        .select("log_date, calories, protein_g")
        .eq("user_id", user.id)
        .gte("log_date", since),
      supabase
        .from("workout_sets")
        .select("created_at, weight_kg, reps")
        .eq("user_id", user.id)
        .gte("created_at", `${since}T00:00:00Z`),
      supabase
        .from("water_logs")
        .select("log_date, amount_ml")
        .eq("user_id", user.id)
        .gte("log_date", since),
    ]);

    setScores(
      (scoreRes.data ?? []).map((s) => ({ date: s.score_date, score: s.total_score }))
    );

    // Body metrics: latest non-null value per day
    const bodyByDay = new Map<string, SeriesPoint>();
    (logRes.data ?? []).forEach((l) => {
      const existing: SeriesPoint = bodyByDay.get(l.log_date) ?? { date: l.log_date };
      bodyByDay.set(l.log_date, {
        ...existing,
        weight: l.weight_kg != null ? Number(l.weight_kg) : (existing.weight as number | null) ?? null,
        bodyFat: l.body_fat_pct != null ? Number(l.body_fat_pct) : (existing.bodyFat as number | null) ?? null,
        muscle: l.muscle_pct != null ? Number(l.muscle_pct) : (existing.muscle as number | null) ?? null,
      });
    });
    setBody(Array.from(bodyByDay.values()));

    // Nutrition + water per day
    const nutByDay = new Map<string, { calories: number; protein: number; water: number }>();
    (mealRes.data ?? []).forEach((m) => {
      const e = nutByDay.get(m.log_date) ?? { calories: 0, protein: 0, water: 0 };
      e.calories += m.calories ?? 0;
      e.protein += Number(m.protein_g ?? 0);
      nutByDay.set(m.log_date, e);
    });
    (waterRes.data ?? []).forEach((w) => {
      const e = nutByDay.get(w.log_date) ?? { calories: 0, protein: 0, water: 0 };
      e.water += w.amount_ml;
      nutByDay.set(w.log_date, e);
    });
    setNutrition(
      Array.from(nutByDay.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => ({ date, ...v, waterL: Math.round(v.water / 100) / 10 }))
    );

    // Training volume (kg lifted) per day
    const volByDay = new Map<string, number>();
    (setRes.data ?? []).forEach((s) => {
      const d = s.created_at.slice(0, 10);
      volByDay.set(d, (volByDay.get(d) ?? 0) + Number(s.weight_kg ?? 0) * (s.reps ?? 0));
    });
    setVolume(
      Array.from(volByDay.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, vol]) => ({ date, volume: Math.round(vol) }))
    );

    setLoading(false);
  }, [supabase, days]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Progress</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Your trends across every metric.
          </p>
        </div>
        <div className="flex gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800" role="tablist" aria-label="Time range">
          {RANGES.map((r) => (
            <button
              key={r.label}
              type="button"
              role="tab"
              aria-selected={days === r.days}
              onClick={() => setDays(r.days)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                days === r.days
                  ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white"
                  : "text-zinc-500"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </header>

      {loading ? (
        <PageSpinner />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardTitle>Health Score</CardTitle>
            {scores.length < 2 ? (
              <p className="py-10 text-center text-sm text-zinc-500">Not enough scores yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={scores} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22a571" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#22a571" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.08} />
                  <XAxis dataKey="date" tickFormatter={dateTick} tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={dateTick} />
                  <Area type="monotone" dataKey="score" stroke="#22a571" strokeWidth={2.5} fill="url(#scoreFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </Card>

          <Card>
            <CardTitle>Body Composition</CardTitle>
            {body.length < 2 ? (
              <p className="py-10 text-center text-sm text-zinc-500">Log weight / body fat to see trends.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={body} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.08} />
                  <XAxis dataKey="date" tickFormatter={dateTick} tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
                  <YAxis tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={dateTick} />
                  <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="#22a571" strokeWidth={2} connectNulls dot={false} />
                  <Line type="monotone" dataKey="bodyFat" name="Body fat (%)" stroke="#f59e0b" strokeWidth={2} connectNulls dot={false} />
                  <Line type="monotone" dataKey="muscle" name="Muscle (%)" stroke="#6366f1" strokeWidth={2} connectNulls dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Card>

          <Card>
            <CardTitle>Calories, Protein & Water</CardTitle>
            {nutrition.length < 2 ? (
              <p className="py-10 text-center text-sm text-zinc-500">Log meals and water to see trends.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={nutrition} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.08} />
                  <XAxis dataKey="date" tickFormatter={dateTick} tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
                  <YAxis tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={dateTick} />
                  <Line type="monotone" dataKey="calories" name="kcal" stroke="#ef4444" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="protein" name="Protein (g)" stroke="#0ea5e9" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="waterL" name="Water (L)" stroke="#22a571" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Card>

          <Card>
            <CardTitle>Workout Volume (kg lifted)</CardTitle>
            {volume.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">Log workouts to see volume.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={volume} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.08} />
                  <XAxis dataKey="date" tickFormatter={dateTick} tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
                  <YAxis tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={dateTick} />
                  <Bar dataKey="volume" fill="#f97316" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
