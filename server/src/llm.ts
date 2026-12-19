// One small wrapper around the LLM. Every call returns JSON validated against a Zod schema.
// Provider order: Claude Code CLI (LLM_PROVIDER=claude-code) > Anthropic (ANTHROPIC_API_KEY) > OpenAI-compatible (Gemini / Groq / OpenAI) > offline.
// "offline" means no key is set: callers fall back to rule-based logic so the app still works end to end.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { spawn } from "node:child_process";
import { z } from "zod";

type ProviderKind = "anthropic" | "claude-code" | "openai-compatible" | "offline";

interface ProviderConfig {
  kind: ProviderKind;
  label: string; // shown in the UI, e.g. "Anthropic · claude-opus-5-5"
  model: string;
  fallbacks?: string[]; // tried in order when the model is overloaded (503) or retired (404)
  baseUrl?: string;
  apiKey?: string;
}

// Read env on every call so a key added to .env (and a server restart) is picked up.
export function getProvider(): ProviderConfig {
  const env = process.env;
  // LLM_PROVIDER=claude-code: no API key; every call runs the local Claude Code CLI headless (`claude -p`),
  // using the signed-in Claude account on this machine. Opt-in, because it only works where Claude Code is installed.
  if (env.LLM_PROVIDER === "claude-code") {
    const model = env.LLM_MODEL || "sonnet";
    return { kind: "claude-code", label: `Claude Code · ${model}`, model };
  }
  if (env.ANTHROPIC_API_KEY) {
    const model = env.ANTHROPIC_MODEL || "claude-opus-5-5";
    return { kind: "anthropic", label: `Anthropic · ${model}`, model };
  }
  if (env.GEMINI_API_KEY) {
    // Free tier: the "-latest" aliases follow Google's current models, so the app keeps working when one is retired.
    const model = env.LLM_MODEL || "gemini-flash-lite-latest";
    return {
      kind: "openai-compatible",
      label: `Gemini · ${model}`,
      model,
      fallbacks: ["gemini-3.5-flash-lite", "gemini-flash-latest"].filter((m) => m !== model),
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

  if (p.kind === "claude-code") {
    const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
    delete jsonSchema.$schema;
    const out = await claudeCode(p.model, system, user, jsonSchema);
    // --json-schema puts the validated object in `structured_output`; fall back to parsing the text reply.
    const value = out.structured_output ?? JSON.parse(String(out.result ?? "").trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
    return schema.parse(value);
  }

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

  // OpenAI-compatible chat completions (Gemini / Groq / OpenAI) with a JSON schema response format.
  const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
  delete jsonSchema.$schema; // some providers reject this key
  const messages = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  // temperature 0 = the same resume gets the same score on a re-run (OpenAI's reasoning models only accept the default).
  const temp = p.label.startsWith("OpenAI") ? {} : { temperature: 0 };
  let res = await chatWithRetry(p, { messages, max_tokens: maxTokens, ...temp, response_format: { type: "json_schema", json_schema: { name: "result", schema: jsonSchema } } });
  if (res.status === 400) {
    // Provider/model without json_schema support: ask for plain JSON and put the schema in the prompt instead.
    const hinted = [
      { role: "system", content: `${system}\nReply with ONLY a JSON object matching this JSON Schema:\n${JSON.stringify(jsonSchema)}` },
      { role: "user", content: user },
    ];
    res = await chatWithRetry(p, { messages: hinted, max_tokens: maxTokens, ...temp, response_format: { type: "json_object" } });
  }
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  const raw = data.choices?.[0]?.message?.content ?? "";
  // Some providers wrap JSON in ```json fences; strip them before parsing.
  const cleaned = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  return schema.parse(JSON.parse(cleaned));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Free tiers (Gemini, Groq) have per-minute limits. On 429/503 we wait and retry with backoff,
 * honouring the Retry-After header when the provider sends one.
 */
async function chatWithRetry(p: ProviderConfig, body: Record<string, unknown>, attempts = 5): Promise<Response> {
  const models = [p.model, ...(p.fallbacks ?? [])];
  let m = 0;
  for (let i = 0; ; i++) {
    let res: Response;
    try {
      res = await fetch(`${p.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.apiKey}` },
        body: JSON.stringify({ model: models[m], ...body }),
        signal: AbortSignal.timeout(60_000), // free tiers sometimes hang; give up and retry
      });
    } catch (e) {
      if (i >= attempts - 1) throw new Error(`The AI provider did not answer in time (${(e as Error).name})`);
      console.warn(`[llm] ${models[m]} request failed (${(e as Error).name}), retrying`);
      if (m < models.length - 1) m++;
      continue;
    }
    // Overloaded (503) or retired (404) model: switch to the next one straight away.
    if ((res.status === 503 || res.status === 404) && m < models.length - 1) {
      console.warn(`[llm] ${models[m]} returned ${res.status}, switching to ${models[m + 1]}`);
      m++;
      continue;
    }
    if ((res.status !== 429 && res.status < 500) || i >= attempts - 1) return res;
    const retryAfter = Number(res.headers.get("retry-after"));
    const wait = retryAfter > 0 ? retryAfter * 1000 : Math.min(30000, 3000 * 2 ** i);
    console.warn(`[llm] ${models[m]} returned ${res.status}, waiting ${Math.round(wait / 1000)}s`);
    await sleep(wait);
  }
}

/** How many resumes to score at once. Free tiers need a small number. */
export function llmConcurrency(): number {
  const fromEnv = Number(process.env.LLM_CONCURRENCY);
  if (fromEnv > 0) return fromEnv;
  const p = getProvider();
  return p.kind === "anthropic" ? 4 : p.kind === "offline" ? 8 : 2;
}

/**
 * Run Claude Code headless: `claude -p` with no tools (it only reads the text we pass), no saved session,
 * and optionally a JSON schema for the answer. The prompt goes in on stdin so long resumes are safe.
 */
async function claudeCode(model: string, system: string, user: string, jsonSchema?: Record<string, unknown>): Promise<Record<string, unknown>> {
  const bin = process.env.CLAUDE_BIN || "claude";
  const args = ["-p", "--output-format", "json", "--model", model, "--system-prompt", system, "--tools", "", "--no-session-persistence"];
  if (jsonSchema) args.push("--json-schema", JSON.stringify(jsonSchema));
  const { stdout, code } = await new Promise<{ stdout: string; code: number | null }>((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.on("error", (e) => reject(new Error(`Could not start Claude Code (${bin}): ${e.message}`)));
    child.on("close", (c) => resolve({ stdout: out, code: c }));
    const timer = setTimeout(() => child.kill(), 180_000);
    child.on("close", () => clearTimeout(timer));
    child.stdin.end(user);
  });
  let res: Record<string, unknown>;
  try { res = JSON.parse(stdout); } catch { throw new Error(`Claude Code exited (${code}) without a JSON reply`); }
  if (res.is_error) throw new Error(`Claude Code: ${String(res.result ?? res.api_error ?? "error").slice(0, 200)}`);
  return res;
}

/** Plain text answer (used by the assistant card). */
export async function generateText(system: string, user: string, maxTokens = 2000): Promise<string> {
  const p = getProvider();
  if (p.kind === "offline") throw new Error("No LLM configured");
  if (p.kind === "claude-code") return String((await claudeCode(p.model, system, user)).result ?? "").trim();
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
  const res = await chatWithRetry(p, {
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}
