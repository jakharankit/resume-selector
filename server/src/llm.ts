// One small wrapper around the LLM. Every call returns JSON validated against a Zod schema.
// Provider order: Anthropic (ANTHROPIC_API_KEY) > OpenAI-compatible (Gemini / Groq / OpenAI) > offline.
// "offline" means no key is set: callers fall back to rule-based logic so the app still works end to end.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

type ProviderKind = "anthropic" | "openai-compatible" | "offline";

interface ProviderConfig {
  kind: ProviderKind;
  label: string; // shown in the UI, e.g. "Anthropic · claude-opus-5-5"
  model: string;
  baseUrl?: string;
  apiKey?: string;
}

// Read env on every call so a key added to .env (and a server restart) is picked up.
export function getProvider(): ProviderConfig {
  const env = process.env;
  if (env.ANTHROPIC_API_KEY) {
    const model = env.ANTHROPIC_MODEL || "claude-opus-5-5";
    return { kind: "anthropic", label: `Anthropic · ${model}`, model };
  }
  if (env.GEMINI_API_KEY) {
    const model = env.LLM_MODEL || "gemini-2.5-flash";
    return {
      kind: "openai-compatible",
      label: `Gemini · ${model}`,
      model,
      apiKey: env.GEMINI_API_KEY,
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    };
  }
  if (env.GROQ_API_KEY) {
    const model = env.LLM_MODEL || "openai/gpt-oss-120b";
    return {
      kind: "openai-compatible",
      label: `Groq · ${model}`,
      model,
      apiKey: env.GROQ_API_KEY,
      baseUrl: "https://api.groq.com/openai/v1",
    };
  }
  if (env.OPENAI_API_KEY) {
    const model = env.LLM_MODEL || "gpt-5-mini";
    return {
      kind: "openai-compatible",
      label: `OpenAI · ${model}`,
      model,
      apiKey: env.OPENAI_API_KEY,
      baseUrl: env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    };
  }
  return { kind: "offline", label: "Offline mode (no LLM key, rule-based)", model: "none" };
}

export const isOffline = () => getProvider().kind === "offline";

let anthropicClient: Anthropic | null = null;
function anthropic() {
  // Created lazily so a missing key never crashes the server at import time.
  if (!anthropicClient) anthropicClient = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return anthropicClient;
}

/** Ask the model for JSON matching `schema`. Throws if the provider is offline or the reply is invalid. */
export async function generateJSON<T extends z.ZodType>(
  schema: T,
  system: string,
  user: string,
  maxTokens = 8000,
): Promise<z.infer<T>> {
  const p = getProvider();
  if (p.kind === "offline") throw new Error("No LLM configured");

  if (p.kind === "anthropic") {
    const effort = (process.env.LLM_EFFORT as "low" | "medium" | "high") || "low";
    const res = await anthropic().messages.parse({
      model: p.model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: user }],
      output_config: { format: zodOutputFormat(schema), effort },
    });
    if (res.stop_reason === "refusal") throw new Error("The model declined this request");
    if (res.stop_reason === "max_tokens") throw new Error("The model reply was cut off (max_tokens)");
    if (!res.parsed_output) throw new Error("The model reply did not match the expected JSON");
    return res.parsed_output as z.infer<T>;
  }

  // OpenAI-compatible chat completions with a JSON schema response format.
  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.apiKey}` },
    body: JSON.stringify({
      model: p.model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "result", schema: z.toJSONSchema(schema) },
      },
    }),
  });
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  const raw = data.choices?.[0]?.message?.content ?? "";
  // Some providers wrap JSON in ```json fences; strip them before parsing.
  const cleaned = raw.replace(/^```(?:json)?\s*|\s*```$/g, "");
  return schema.parse(JSON.parse(cleaned));
}

/** Plain text answer (used by the assistant card). */
export async function generateText(system: string, user: string, maxTokens = 2000): Promise<string> {
  const p = getProvider();
  if (p.kind === "offline") throw new Error("No LLM configured");
  if (p.kind === "anthropic") {
    const res = await anthropic().messages.create({
      model: p.model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: user }],
      output_config: { effort: "low" },
    });
    return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  }
  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.apiKey}` },
    body: JSON.stringify({
      model: p.model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}
