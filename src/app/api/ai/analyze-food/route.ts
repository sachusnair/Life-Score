import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAiProvider } from "@/lib/ai";
import { FOOD_ANALYSIS_PROMPT } from "@/lib/ai/prompts";
import type { FoodAnalysis } from "@/lib/types";

export const maxDuration = 60;

/**
 * POST /api/ai/analyze-food
 * Body: { image: string (data URL or public URL) }
 * Returns AI nutrition analysis of the meal photo.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { image?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!body.image || typeof body.image !== "string") {
    return NextResponse.json({ error: "image is required" }, { status: 400 });
  }
  // ~6MB limit on inline images to stay within serverless body limits
  if (body.image.length > 8_000_000) {
    return NextResponse.json({ error: "Image too large (max ~6MB)" }, { status: 413 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "AI provider not configured. Set OPENAI_API_KEY." },
      { status: 503 }
    );
  }

  try {
    const ai = getAiProvider();
    const analysis = await ai.visionJson<FoodAnalysis>(FOOD_ANALYSIS_PROMPT, body.image);

    if (analysis.name === "not_food") {
      return NextResponse.json(
        { error: "No food detected in this image." },
        { status: 422 }
      );
    }
    return NextResponse.json(analysis);
  } catch (err) {
    console.error("Food analysis failed:", err);
    return NextResponse.json({ error: "Analysis failed. Try again." }, { status: 502 });
  }
}
