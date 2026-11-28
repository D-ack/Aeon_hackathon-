import "server-only";
import { GoogleGenAI, ApiError } from "@google/genai";
import { z } from "zod";

/**
 * The ONLY place AEON talks to an AI model (Google Gemini).
 * Every AI feature calls askJSON(); when GEMINI_API_KEY is missing or every model fails,
 * callers get `null` and use their own offline fallback so the demo never breaks.
 *
 * GEMINI_MODEL may be a comma-separated list: models are tried in order, so a model that is
 * overloaded (503), rate-limited (429), retired (404) or slow (timeout) falls through to the next.
 */

export const AI_MODELS = (process.env.GEMINI_MODEL || "gemini-3.5-flash,gemini-3.6-flash,gemini-3.5-flash-lite")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);
export const AI_MODEL = AI_MODELS[0];

/** Low-latency list for chat and grading (GEMINI_FAST_MODEL, comma-separated). */
export const FAST_MODELS = (process.env.GEMINI_FAST_MODEL || "gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.5-flash")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

const TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 45_000);

let client: GoogleGenAI | null = null;
export function aiEnabled() {
  return Boolean(process.env.GEMINI_API_KEY);
}
function getClient() {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { timeout: TIMEOUT_MS } });
  return client;
}

export type AiImage = { mediaType: string; base64: string };

/** Pull the first JSON object/array out of a model reply (tolerates code fences). */
function extractJSON(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.search(/[[{]/);
  if (start < 0) throw new Error("No JSON in reply");
  const close = body[start] === "{" ? "}" : "]";
  return JSON.parse(body.slice(start, body.lastIndexOf(close) + 1));
}

/**
 * Ask Gemini for strict JSON and validate it with a zod schema.
 * Returns null if AI is off, the key is rejected, or no model produced valid JSON.
 */
export async function askJSON<S extends z.ZodTypeAny>(opts: {
  system: string;
  prompt: string;
  schema: S;
  images?: AiImage[];
  maxTokens?: number;
  /** use the low-latency model list (grading, quick extraction) */
  fast?: boolean;
}): Promise<z.output<S> | null> {
  if (!aiEnabled()) return null;

  const parts = [
    ...(opts.images ?? []).map((img) => ({ inlineData: { mimeType: img.mediaType, data: img.base64 } })),
    { text: `${opts.prompt}\n\nRespond with ONLY valid JSON.` },
  ];

  for (const model of opts.fast ? FAST_MODELS : AI_MODELS) {
    // one retry on the same model for a bad/invalid reply, then move on
    for (let attempt = 0; attempt < 2; attempt++) {
      const started = Date.now();
      try {
        const res = await getClient().models.generateContent({
          model,
          contents: [{ role: "user", parts }],
          config: {
            systemInstruction: opts.system,
            responseMimeType: "application/json",
            maxOutputTokens: opts.maxTokens ?? 8192,
            temperature: 0.4,
          },
        });
        const text = res.text ?? "";
        if (!text) {
          console.warn(`[ai] ${model} empty reply`, res.promptFeedback?.blockReason ?? res.candidates?.[0]?.finishReason);
          continue;
        }
        const parsed = opts.schema.safeParse(extractJSON(text));
        if (parsed.success) {
          const data: z.output<S> = parsed.data;
          console.info(`[ai] ${model} ok in ${Date.now() - started}ms`);
          return data;
        }
        console.warn(`[ai] ${model} schema validation failed`, parsed.error.issues.slice(0, 3));
      } catch (err) {
        const status = err instanceof ApiError ? err.status : undefined;
        if (status === 401 || status === 403) {
          console.error("[ai] key rejected:", err instanceof Error ? err.message.slice(0, 200) : err);
          return null; // a bad key won't work on any model
        }
        console.warn(`[ai] ${model} failed (${status ?? "network/timeout"}) after ${Date.now() - started}ms`);
        break; // 400/404/429/503/timeout: try the next model
      }
    }
  }
  return null;
}

/** Plain-text (markdown) chat reply with the same model fallback. Returns null when AI is off or fails. */
export async function askText(opts: {
  system: string;
  history: { role: "user" | "assistant"; content: string }[];
  maxTokens?: number;
}): Promise<string | null> {
  if (!aiEnabled()) return null;
  const contents = opts.history.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  for (const model of FAST_MODELS) {
    const started = Date.now();
    try {
      const res = await getClient().models.generateContent({
        model,
        contents,
        config: { systemInstruction: opts.system, maxOutputTokens: opts.maxTokens ?? 4096, temperature: 0.6 },
      });
      const text = res.text?.trim();
      if (text) {
        console.info(`[ai] ${model} chat ok in ${Date.now() - started}ms`);
        return text;
      }
    } catch (err) {
      const status = err instanceof ApiError ? err.status : undefined;
      if (status === 401 || status === 403) return null;
      console.warn(`[ai] ${model} chat failed (${status ?? "network/timeout"})`);
    }
  }
  return null;
}
