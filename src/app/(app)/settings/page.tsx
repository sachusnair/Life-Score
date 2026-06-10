"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useProfileStore } from "@/stores/profile";
import { Card, CardTitle } from "@/components/ui/Card";
import { PageSpinner, Spinner } from "@/components/ui/Spinner";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

interface GoalFields {
  daily_calorie_goal: number;
  daily_protein_goal: number;
  daily_water_goal_ml: number;
  daily_steps_goal: number;
  sleep_goal_hours: number;
}

export default function SettingsPage() {
  const supabase = createClient();
  const router = useRouter();
  const { profile, loading, fetch: fetchProfile, setProfile } = useProfileStore();
  const [form, setForm] = useState<GoalFields | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (profile && !form) {
      setForm({
        daily_calorie_goal: profile.daily_calorie_goal,
        daily_protein_goal: profile.daily_protein_goal,
        daily_water_goal_ml: profile.daily_water_goal_ml,
        daily_steps_goal: profile.daily_steps_goal,
        sleep_goal_hours: profile.sleep_goal_hours,
      });
      setName(profile.name);
    }
  }, [profile, form]);

  if (loading || !profile || !form) return <PageSpinner />;

  async function save() {
    if (!form || !profile) return;
    setSaving(true);
    setSaved(false);
    const { data, error } = await supabase
      .from("profiles")
      .update({ name, ...form })
      .eq("id", profile.id)
      .select()
      .single();
    setSaving(false);
    if (!error && data) {
      setProfile(data);
      setSaved(true);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const fields: Array<{ key: keyof GoalFields; label: string; step?: string }> = [
    { key: "daily_calorie_goal", label: "Daily calories (kcal)" },
    { key: "daily_protein_goal", label: "Daily protein (g)" },
    { key: "daily_water_goal_ml", label: "Daily water (ml)" },
    { key: "daily_steps_goal", label: "Daily steps" },
    { key: "sleep_goal_hours", label: "Sleep goal (hours)", step: "0.5" },
  ];

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{profile.email}</p>
      </header>

      <Card>
        <CardTitle>Profile & daily goals</CardTitle>
        <div className="space-y-4">
          <div>
            <label htmlFor="name" className="label">Name</label>
            <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            {fields.map((f) => (
              <div key={f.key}>
                <label htmlFor={f.key} className="label !text-xs">{f.label}</label>
                <input
                  id={f.key}
                  type="number"
                  step={f.step ?? "1"}
                  className="input"
                  value={form[f.key]}
                  onChange={(e) =>
                    setForm({ ...form, [f.key]: Number(e.target.value) })
                  }
                />
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={save} disabled={saving} className="btn-primary">
              {saving ? <Spinner className="border-white/40 border-t-white" /> : "Save changes"}
            </button>
            {saved && <span className="text-sm font-medium text-brand-600 dark:text-brand-400">Saved ✓</span>}
          </div>
        </div>
      </Card>

      <Card>
        <CardTitle>Appearance</CardTitle>
        <div className="flex items-center justify-between">
          <p className="text-sm">Light / dark mode</p>
          <ThemeToggle />
        </div>
      </Card>

      <Card>
        <CardTitle>Account</CardTitle>
        <button
          type="button"
          onClick={signOut}
          className="rounded-xl bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-100 dark:bg-red-950/50 dark:text-red-400"
        >
          Sign out
        </button>
      </Card>
    </div>
  );
}
