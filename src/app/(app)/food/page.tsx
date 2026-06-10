"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { format } from "date-fns";
import { Camera, Search, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { FoodAnalysis, Meal, MealType } from "@/lib/types";
import { Card, CardTitle } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";

const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function FoodPage() {
  const supabase = createClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<FoodAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<MealType | "all">("all");

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("meals")
      .select("*")
      .eq("user_id", user.id)
      .order("eaten_at", { ascending: false })
      .limit(60);
    setMeals((data ?? []) as Meal[]);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleFile(file: File) {
    setError(null);
    setAnalysis(null);
    if (file.size > 6 * 1024 * 1024) {
      setError("Image too large — max 6MB.");
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setPreview(dataUrl);
    setAnalyzing(true);
    try {
      const res = await fetch("/api/ai/analyze-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: dataUrl }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Analysis failed.");
        return;
      }
      setAnalysis(json as FoodAnalysis);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function saveMeal() {
    if (!analysis || !preview) return;
    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Upload photo to Supabase Storage
      let imageUrl: string | null = null;
      const blob = await (await fetch(preview)).blob();
      const path = `${user.id}/${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("meal-photos")
        .upload(path, blob, { contentType: blob.type || "image/jpeg" });
      if (!uploadError) {
        imageUrl = supabase.storage.from("meal-photos").getPublicUrl(path).data.publicUrl;
      }

      const { error: insertError } = await supabase.from("meals").insert({
        user_id: user.id,
        name: analysis.name,
        meal_type: MEAL_TYPES.includes(analysis.meal_type) ? analysis.meal_type : "snack",
        image_url: imageUrl,
        calories: Math.round(analysis.calories),
        protein_g: analysis.protein_g,
        carbs_g: analysis.carbs_g,
        fat_g: analysis.fat_g,
        fiber_g: analysis.fiber_g,
        sugar_g: analysis.sugar_g,
        portion_size: analysis.portion_size,
        health_rating: Math.round(analysis.health_rating),
        ai_confidence: analysis.confidence,
        ai_comments: analysis.comments,
      });

      if (insertError) {
        setError(insertError.message);
        return;
      }
      setPreview(null);
      setAnalysis(null);
      load();
    } finally {
      setSaving(false);
    }
  }

  const filtered = meals.filter((m) => {
    if (typeFilter !== "all" && m.meal_type !== typeFilter) return false;
    if (search && !m.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Food Tracker</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Snap a photo — AI estimates calories, macros and a health rating.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>
            <span className="flex items-center gap-1.5">
              <Sparkles size={14} className="text-brand-500" /> AI Meal Analysis
            </span>
          </CardTitle>

          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = "";
            }}
          />

          {!preview ? (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex w-full flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-zinc-300 py-14 text-zinc-500 transition hover:border-brand-400 hover:text-brand-600 dark:border-zinc-700"
            >
              <Camera size={36} />
              <span className="text-sm font-semibold">Take or upload a meal photo</span>
            </button>
          ) : (
            <div className="space-y-4">
              {/* data: URL preview — next/image doesn't support data URLs */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Meal preview" className="max-h-72 w-full rounded-2xl object-cover" />

              {analyzing && (
                <p className="flex items-center gap-2 text-sm text-zinc-500">
                  <Spinner /> Analyzing your meal…
                </p>
              )}

              {analysis && (
                <div className="space-y-3 rounded-2xl bg-zinc-50 p-4 dark:bg-zinc-900">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{analysis.name}</p>
                      <p className="text-xs capitalize text-zinc-500">
                        {analysis.meal_type} · {analysis.portion_size}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-900 dark:text-brand-300">
                      {analysis.health_rating}/10
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
                    {[
                      ["kcal", Math.round(analysis.calories)],
                      ["protein", `${analysis.protein_g}g`],
                      ["carbs", `${analysis.carbs_g}g`],
                      ["fat", `${analysis.fat_g}g`],
                      ["fiber", `${analysis.fiber_g}g`],
                      ["sugar", `${analysis.sugar_g}g`],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-white p-2 dark:bg-zinc-800">
                        <p className="text-sm font-bold">{value}</p>
                        <p className="text-[10px] uppercase text-zinc-500">{label}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {analysis.comments}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    AI confidence: {Math.round(analysis.confidence * 100)}%
                  </p>
                  <div className="flex gap-2">
                    <button type="button" onClick={saveMeal} disabled={saving} className="btn-primary flex-1">
                      {saving ? <Spinner className="border-white/40 border-t-white" /> : "Save meal"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPreview(null);
                        setAnalysis(null);
                      }}
                      className="btn-secondary"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              )}

              {!analyzing && !analysis && (
                <button type="button" onClick={() => setPreview(null)} className="btn-secondary w-full">
                  Try another photo
                </button>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400">
              {error}
            </p>
          )}
        </Card>

        <Card>
          <CardTitle>Meal History</CardTitle>
          <div className="mb-3 flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search meals…"
                aria-label="Search meals"
                className="input !pl-9"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as MealType | "all")}
              aria-label="Filter by meal type"
              className="input !w-32"
            >
              <option value="all">All types</option>
              {MEAL_TYPES.map((t) => (
                <option key={t} value={t} className="capitalize">
                  {t}
                </option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500">No meals found.</p>
          ) : (
            <ul className="max-h-[28rem] space-y-2.5 overflow-y-auto pr-1">
              {filtered.map((m) => (
                <li key={m.id} className="flex items-center gap-3 rounded-xl border border-zinc-100 p-2.5 dark:border-zinc-800">
                  {m.image_url ? (
                    <Image
                      src={m.image_url}
                      alt={m.name}
                      width={52}
                      height={52}
                      className="h-13 w-13 shrink-0 rounded-xl object-cover"
                      style={{ width: 52, height: 52 }}
                    />
                  ) : (
                    <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-xl dark:bg-zinc-800">
                      🍽️
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{m.name}</p>
                    <p className="text-xs text-zinc-500">
                      {format(new Date(m.eaten_at), "d MMM, HH:mm")} · {m.calories ?? "?"} kcal ·{" "}
                      {m.protein_g ?? "?"}g protein
                    </p>
                  </div>
                  {m.health_rating != null && (
                    <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-bold dark:bg-zinc-800">
                      {m.health_rating}/10
                    </span>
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
