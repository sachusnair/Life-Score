"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Send } from "lucide-react";
import { motion } from "framer-motion";
import { Spinner } from "@/components/ui/Spinner";

interface ChatBubble {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "Why did my score drop?",
  "Create today's workout",
  "Suggest a high-protein dinner",
  "Analyze my progress",
  "How can I improve my sleep?",
];

export default function CoachPage() {
  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [input, setInput] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || sending) return;
    setError(null);
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setSending(true);
    try {
      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "The coach is unavailable right now.");
        return;
      }
      setConversationId(json.conversationId);
      setMessages((prev) => [...prev, { role: "assistant", content: json.reply }]);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-9rem)] flex-col lg:h-[calc(100dvh-6rem)]">
      <header className="mb-4">
        <h1 className="text-2xl font-bold">AI Coach</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Your coach knows your full history — ask anything.
        </p>
      </header>

      <div className="card flex flex-1 flex-col overflow-hidden !p-0">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <span className="rounded-2xl bg-brand-50 p-4 text-brand-500 dark:bg-brand-950">
                <Bot size={32} />
              </span>
              <p className="max-w-sm text-sm text-zinc-500">
                Ask about your score, nutrition, training or recovery. Answers are grounded in
                your real data.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="rounded-xl bg-zinc-100 px-3.5 py-2 text-xs font-medium transition hover:bg-brand-50 hover:text-brand-700 dark:bg-zinc-800 dark:hover:bg-brand-950"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed sm:max-w-[70%] ${
                  m.role === "user"
                    ? "bg-brand-500 text-white"
                    : "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100"
                }`}
              >
                {m.content}
              </div>
            </motion.div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-sm text-zinc-500">
              <Spinner /> Coach is thinking…
            </div>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600 dark:bg-red-950/50 dark:text-red-400">
              {error}
            </p>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          className="flex gap-2 border-t border-zinc-100 p-4 dark:border-zinc-800"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message your coach…"
            aria-label="Message your coach"
            className="input flex-1"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="btn-primary !px-4"
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
