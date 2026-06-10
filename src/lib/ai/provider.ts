/**
 * Modular AI provider abstraction.
 *
 * Application code only depends on this interface; concrete providers
 * (OpenAI today, others later) are registered in src/lib/ai/index.ts.
 * Swapping providers is a config change (AI_PROVIDER env var), never an
 * application-logic change.
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiProvider {
  /** Plain conversational completion. */
  chat(messages: ChatMessage[]): Promise<string>;

  /**
   * Completion constrained to JSON output. The prompt must describe the
   * expected shape; the provider guarantees the response parses as JSON.
   */
  chatJson<T>(messages: ChatMessage[]): Promise<T>;

  /**
   * Vision completion constrained to JSON output.
   * @param imageDataUrl data: URL or https URL of the image
   */
  visionJson<T>(prompt: string, imageDataUrl: string): Promise<T>;
}
