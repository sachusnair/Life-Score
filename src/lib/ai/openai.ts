import OpenAI from "openai";
import type { AiProvider, ChatMessage } from "./provider";

const CHAT_MODEL = process.env.AI_CHAT_MODEL ?? "gpt-4o-mini";
const VISION_MODEL = process.env.AI_VISION_MODEL ?? "gpt-4o-mini";

export class OpenAiProvider implements AiProvider {
  private client: OpenAI;

  constructor(apiKey = process.env.OPENAI_API_KEY) {
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }
    this.client = new OpenAI({ apiKey });
  }

  async chat(messages: ChatMessage[]): Promise<string> {
    const res = await this.client.chat.completions.create({
      model: CHAT_MODEL,
      messages,
      temperature: 0.7,
      max_tokens: 1024,
    });
    return res.choices[0]?.message?.content ?? "";
  }

  async chatJson<T>(messages: ChatMessage[]): Promise<T> {
    const res = await this.client.chat.completions.create({
      model: CHAT_MODEL,
      messages,
      temperature: 0.3,
      max_tokens: 1024,
      response_format: { type: "json_object" },
    });
    return JSON.parse(res.choices[0]?.message?.content ?? "{}") as T;
  }

  async visionJson<T>(prompt: string, imageDataUrl: string): Promise<T> {
    const res = await this.client.chat.completions.create({
      model: VISION_MODEL,
      temperature: 0.3,
      max_tokens: 1024,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageDataUrl } },
          ],
        },
      ],
    });
    return JSON.parse(res.choices[0]?.message?.content ?? "{}") as T;
  }
}
