import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAiProvider, type ChatMessage } from "@/lib/ai";
import { coachSystemPrompt } from "@/lib/ai/prompts";
import { buildUserContext } from "@/lib/server/context";

export const maxDuration = 60;

/**
 * POST /api/ai/coach
 * Body: { conversationId?: string, message: string }
 * Conversational AI coach grounded in the user's full health history.
 * Persists both sides of the exchange to ai_conversations / ai_messages.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { conversationId?: string; message?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const message = body.message?.trim();
  if (!message || message.length > 4000) {
    return NextResponse.json({ error: "message is required (max 4000 chars)" }, { status: 400 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "AI provider not configured. Set OPENAI_API_KEY." },
      { status: 503 }
    );
  }

  // Resolve or create the conversation
  let conversationId = body.conversationId ?? null;
  if (conversationId) {
    const { data: conv } = await supabase
      .from("ai_conversations")
      .select("id")
      .eq("id", conversationId)
      .eq("user_id", user.id)
      .single();
    if (!conv) conversationId = null;
  }
  if (!conversationId) {
    const { data: conv, error } = await supabase
      .from("ai_conversations")
      .insert({ user_id: user.id, title: message.slice(0, 60) })
      .select("id")
      .single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    conversationId = conv.id;
  }

  // Prior turns for continuity (last 20)
  const { data: history } = await supabase
    .from("ai_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(20);

  const context = await buildUserContext(supabase, user.id);
  const messages: ChatMessage[] = [
    { role: "system", content: coachSystemPrompt(context) },
    ...((history ?? []) as ChatMessage[]),
    { role: "user", content: message },
  ];

  try {
    const ai = getAiProvider();
    const reply = await ai.chat(messages);

    await supabase.from("ai_messages").insert([
      { conversation_id: conversationId, user_id: user.id, role: "user", content: message },
      { conversation_id: conversationId, user_id: user.id, role: "assistant", content: reply },
    ]);

    return NextResponse.json({ conversationId, reply });
  } catch (err) {
    console.error("AI coach failed:", err);
    return NextResponse.json({ error: "Coach unavailable. Try again." }, { status: 502 });
  }
}
