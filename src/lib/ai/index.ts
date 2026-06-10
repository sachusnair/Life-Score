import type { AiProvider } from "./provider";
import { OpenAiProvider } from "./openai";

export type { AiProvider, ChatMessage } from "./provider";

type ProviderFactory = () => AiProvider;

/** Register new providers here — no other code changes required. */
const registry: Record<string, ProviderFactory> = {
  openai: () => new OpenAiProvider(),
};

let instance: AiProvider | null = null;

/** Resolve the configured AI provider (AI_PROVIDER env var, default openai). */
export function getAiProvider(): AiProvider {
  if (!instance) {
    const id = process.env.AI_PROVIDER ?? "openai";
    const factory = registry[id];
    if (!factory) {
      throw new Error(`Unknown AI provider "${id}". Registered: ${Object.keys(registry).join(", ")}`);
    }
    instance = factory();
  }
  return instance;
}
