"use client";

import { useCallback, useEffect, useState } from "react";
import { format, subDays } from "date-fns";
import { Droplets, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useProfileStore } from "@/stores/profile";
import { WATER_QUICK_AMOUNTS } from "@/lib/constants";
import { formatMl, todayISO } from "@/lib/utils";
import { Card, CardTitle } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { PageSpinner } from "@/components/ui/Spinner";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function WaterPage() {
  const supabase = createClient();
  const { profile, fetch: fetchProfile } = useProfileStore();
  const [todayMl, setTodayMl] = useState<number | null>(null);
  const [weekSeries, setWeekSeries] = useState<Array<{ day: string; ml: number }>>([]);
  const [custom, setCustom] = useState("");

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const weekAgo = format(subDays(new Date(), 6), "yyyy-MM-dd");
    const { data } = await supabase
      .from("water_logs")
      .select("amount_ml, log_date")
      .eq("user_id", user.id)
      .gte("log_date", weekAgo);

    const byDay = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      byDay.set(format(subDays(new Date(), i), "yyyy-MM-dd"), 0);
    }
    (data ?? []).forEach((w) => {
      byDay.set(w.log_date, (byDay.get(w.log_date) ?? 0) + w.amount_ml);
    });

    setTodayMl(byDay.get(todayISO()) ?? 0);
    setWeekSeries(
      Array.from(byDay.entries()).map(([date, ml]) => ({
        day: format(new Date(date), "EEE"),
        ml,
      }))
    );
  }, [supabase]);

  useEffect(() => {
    fetchProfile();
    load();
  }, [fetchProfile, load]);

  async function addWater(amountMl: number) {
    if (amountMl <= 0) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setTodayMl((v) => (v ?? 0) + amountMl);
    await supabase.from("water_logs").insert({ user_id: user.id, amount_ml: amountMl });
    load();
  }

  if (todayMl === null || !profile) return <PageSpinner />;

  const goal = profile.daily_water_goal_ml;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Water Tracker</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Stay hydrated — goal {formatMl(goal)} per day.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="flex flex-col items-center py-8">
          <ProgressRing progress={todayMl / goal} size={190} strokeWidth={16} colorClass="stroke-sky-500">
            <Droplets size={28} className="mb-1 text-sky-500" />
            <span className="text-3xl font-bold">{formatMl(todayMl)}</span>
            <span className="text-xs text-zinc-500">of {formatMl(goal)}</span>
          </ProgressRing>

          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            {WATER_QUICK_AMOUNTS.map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => addWater(ml)}
                className="rounded-xl bg-sky-50 px-5 py-2.5 text-sm font-semibold text-sky-600 transition hover:bg-sky-100 active:scale-95 dark:bg-sky-950 dark:text-sky-300 dark:hover:bg-sky-900"
              >
                +{formatMl(ml)}
              </button>
            ))}
          </div>

          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const ml = parseInt(custom, 10);
              if (ml > 0) {
                addWater(ml);
                setCustom("");
              }
            }}
          >
            <input
              type="number"
              min={1}
              inputMode="numeric"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Custom (ml)"
              aria-label="Custom amount in millilitres"
              className="input !w-36"
            />
            <button type="submit" className="btn-primary !px-4" aria-label="Add custom amount">
              <Plus size={18} />
            </button>
          </form>
        </Card>

        <Card>
          <CardTitle>Last 7 days</CardTitle>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={weekSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="currentColor" opacity={0.5} />
              <YAxis tick={{ fontSize: 11 }} stroke="currentColor" opacity={0.5} />
              <Tooltip
                formatter={(value: number) => [formatMl(value), "Water"]}
                contentStyle={{ borderRadius: 12, border: "1px solid rgba(0,0,0,0.08)" }}
              />
              <Bar dataKey="ml" fill="#0ea5e9" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}
