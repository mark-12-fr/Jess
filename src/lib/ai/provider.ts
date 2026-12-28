import "server-only";
import { z } from "zod";

export class AiError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

/** The provider answered, but not in the format we asked for. */
class BadAnswer extends AiError {
  constructor() {
    super("unreadable answer.");
  }
}

export interface GenerateOptions<T extends z.ZodType> {
  provider: string;
  model: string;
  system: string;
  user: string;
  schema: T;
}

const ollamaUrl = () => process.env.OLLAMA_URL || "http://127.0.0.1:11434";

/* ---------- automatic order: cloud first, local model last ---------- */

interface Cloud {
  id: "gemini" | "gemini-lite" | "groq" | "openrouter";
  name: string;
  url: string;
  key: () => string | undefined;
  model: () => string;
  /** Seconds to wait before moving on to the next provider. */
  timeout: number;
  extra?: Record<string, unknown>;
  /** For models that do not reliably follow response_format: also spell the schema out in the prompt. */
  schemaInPrompt?: boolean;
}

const CLOUD: Cloud[] = [
  {
    id: "gemini",
    name: "Gemini",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    key: () => process.env.GEMINI_API_KEY,
    model: () => process.env.GEMINI_MODEL || "gemini-helium",
    // When overloaded it can hang for a long time before failing.
    timeout: 20,
    extra: { reasoning_effort: "low" },
  },
  {
    // Same key, but usually free when the main model is overloaded.
    id: "gemini-lite",
    name: "Gemini Lite",
    url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    key: () => process.env.GEMINI_API_KEY,
    model: () => process.env.GEMINI_LITE_MODEL || "gemini-3.5-flash-lite",
    timeout: 30,
    extra: { reasoning_effort: "low" },
  },
  {
    id: "groq",
    name: "Groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    key: () => process.env.GROQ_API_KEY,
    model: () => process.env.GROQ_MODEL || "openai/gpt-oss-120b",
    timeout: 30,
    extra: { reasoning_effort: "low" },
    schemaInPrompt: true,
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    url: "https://openrouter.ai/api/v1/chat/completions",
    key: () => process.env.OPENROUTER_API_KEY,
    model: () => process.env.OPENROUTER_MODEL || "openrouter/free",
    timeout: 60,
    schemaInPrompt: true,
  },
];

const MINUTE = 60_000;
/** Providers that are out of quota or down, and when to try them again. Resets when the server restarts. */
const restingUntil = new Map<string, number>();

/** "auto" walks the chain above; "ollama" never leaves this computer. */
export function resolveProvider(requested: string): "auto" | "ollama" {
  return (requested || process.env.LLM_PROVIDER) === "ollama" ? "ollama" : "auto";
}

export async function providerStatus() {
  let models: string[] = [];
  let ollamaUp = false;
  try {
    const res = await fetch(`${ollamaUrl()}/api/tags`, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    const body = (await res.json()) as { models?: { name: string }[] };
    models = body.models?.map((m) => m.name) ?? [];
    ollamaUp = res.ok;
  } catch {
    /* reported as not running */
  }
  return {
    defaultProvider: resolveProvider(""),
    cloud: CLOUD.map((c) => {
      const until = restingUntil.get(c.id) ?? 0;
      return { id: c.id, name: c.name, model: c.model(), keySet: Boolean(c.key()), restingUntil: until > Date.now() ? until : null };
    }),
    ollama: { running: ollamaUp, models, model: process.env.OLLAMA_MODEL || "gpt-oss:20b" },
  };
}
export type ProviderStatus = Awaited<ReturnType<typeof providerStatus>>;

export async function generate<T extends z.ZodType>(options: GenerateOptions<T>): Promise<{ result: z.infer<T>; via: string }> {
  const provider = resolveProvider(options.provider);
  if (provider === "ollama") return { result: await viaOllama(options), via: "Local model" };

  const problems: string[] = [];
  for (const cloud of CLOUD) {
    if (!cloud.key()) continue;
    if ((restingUntil.get(cloud.id) ?? 0) > Date.now()) {
      problems.push(`${cloud.name}: resting after an earlier limit or error.`);
      continue;
    }
    try {
      const result = await viaCloud(cloud, options).catch((error) => {
        // Groq answers in about a second, so a malformed answer is worth one more try there.
        if (error instanceof BadAnswer && cloud.id === "groq") return viaCloud(cloud, options);
        throw error;
      });
      return { result, via: cloud.name };
    } catch (error) {
      const reason = error instanceof AiError ? error.message : "unexpected error.";
      console.warn(`AI fallback: ${cloud.name}: ${reason}`);
      problems.push(`${cloud.name}: ${reason}`);
    }
  }
  try {
    // A model name in the request belongs to a single provider, so it is not used here.
    return { result: await viaOllama({ ...options, model: "" }), via: "Local model" };
  } catch (error) {
    if (!(error instanceof AiError) || !problems.length) throw error;
    throw new AiError(`No AI could answer. ${problems.join(" ")} Local model: ${error.message}`, 503);
  }
}

/** How long to leave a provider alone after a failed response. 0 = the request was the problem, not the provider. */
function restTime(res: Response, detail: string) {
  if (res.status === 429) {
    if (/per[ _-]?day/i.test(detail)) return 60 * MINUTE;
    const seconds = Number(res.headers.get("retry-after")) || Number(/"retryDelay":\s*"([\d.]+)s"/.exec(detail)?.[1]) || 60;
    return Math.min(seconds * 1000, 60 * MINUTE);
  }
  if ([401, 402, 403].includes(res.status)) return 10 * MINUTE;
  return res.status >= 500 ? 3 * MINUTE : 0;
}

function explain(status: number, model: string) {
  if (status === 429) return "free limit reached.";
  if (status === 402) return "out of credits.";
  if (status === 401 || status === 403) return "API key was rejected.";
  if (status === 404) return `model "${model}" was not found.`;
  if (status >= 500) return "too busy right now.";
  if (status === 413) return "message is too long for this plan.";
  return `error ${status}.`;
}

async function viaCloud<T extends z.ZodType>(cloud: Cloud, { system, user, schema }: GenerateOptions<T>) {
  const format = z.toJSONSchema(schema);
  delete format.$schema;
  const model = cloud.model();
  const strict = cloud.id === "groq" && model.includes("gpt-oss");
  let content: string;
  try {
    const res = await fetch(cloud.url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${cloud.key()}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: cloud.schemaInPrompt ? `${system}\n\nAnswer with one JSON object matching this schema:\n${JSON.stringify(format)}` : system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_schema", json_schema: { name: "answer", schema: format, ...(strict ? { strict: true } : {}) } },
        ...cloud.extra,
      }),
      signal: AbortSignal.timeout(cloud.timeout * 1000),
      cache: "no-store",
    });
    const raw = await res.text();
    if (!res.ok) {
      if (raw.includes("json_validate_failed")) throw new BadAnswer();
      const rest = restTime(res, raw);
      if (rest) restingUntil.set(cloud.id, Date.now() + rest);
      throw new AiError(explain(res.status, model), res.status);
    }
    content = JSON.parse(raw).choices?.[0]?.message?.content ?? "";
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error instanceof SyntaxError) throw new BadAnswer();
    restingUntil.set(cloud.id, Date.now() + 3 * MINUTE);
    throw new AiError(error instanceof Error && error.name === "TimeoutError" ? "took too long." : "could not be reached.");
  }
  try {
    return parseJson(content.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""), schema);
  } catch {
    throw new BadAnswer();
  }
}

function parseJson<T extends z.ZodType>(raw: string, schema: T): z.infer<T> {
  const parsed = schema.safeParse(JSON.parse(raw));
  if (!parsed.success) throw new AiError("The AI returned an incomplete answer. Please try again.");
  return parsed.data;
}

async function viaOllama<T extends z.ZodType>({ model, system, user, schema }: GenerateOptions<T>) {
  const id = model || process.env.OLLAMA_MODEL || "gpt-oss:20b";
  const format = z.toJSONSchema(schema);
  const body = {
    model: id,
    stream: true,
    format,
    keep_alive: "30m",
    ...(id.startsWith("gpt-oss") ? { think: "low" } : {}),
    options: { num_ctx: 16384, temperature: 0.6 },
    messages: [
      { role: "system", content: `${system}\n\nAnswer with one JSON object matching this schema:\n${JSON.stringify(format)}` },
      { role: "user", content: user },
    ],
  };

  for (let attempt = 1; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${ollamaUrl()}/api/chat`, { method: "POST", body: JSON.stringify(body), cache: "no-store" });
    } catch {
      throw new AiError("Cannot reach Ollama. Start it with `ollama serve`, then retry.", 503);
    }
    if (!res.ok || !res.body) {
      const detail = await res.text().catch(() => "");
      throw new AiError(`Ollama error ${res.status}: ${detail.slice(0, 300)}`);
    }
    let buffer = "";
    let content = "";
    const decoder = new TextDecoder();
    const take = (line: string) => {
      if (!line.trim()) return;
      const chunk = JSON.parse(line) as { message?: { content?: string }; error?: string };
      if (chunk.error) throw new AiError(`Ollama: ${chunk.error}`);
      content += chunk.message?.content ?? "";
    };
    for await (const piece of res.body as unknown as AsyncIterable<Uint8Array>) {
      buffer += decoder.decode(piece, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(take);
    }
    take(buffer);
    try {
      return parseJson(content, schema);
    } catch {
      if (attempt >= 2) throw new AiError("The local model returned an unreadable answer. Please try again.");
    }
  }
}
