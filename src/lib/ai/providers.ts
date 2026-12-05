import type { AIProviderId, Profile } from "../types";
import { newId } from "../utils";
import type { ToolSpec } from "./tools";

/* Provider-neutral chat transcript used by the agent loop. */
export interface ToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export type AgentMessage =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; toolCalls?: ToolCall[]; providerParts?: unknown[] }
  | { role: "tool"; toolCallId: string; name: string; content: string };

export interface ChatRequest {
  system: string;
  messages: AgentMessage[];
  tools?: ToolSpec[];
  signal?: AbortSignal;
  /** Receives the full visible text so far (thinking blocks stripped). */
  onText?: (text: string) => void;
}

export interface ChatResult {
  text: string;
  toolCalls: ToolCall[];
  providerParts?: unknown[];
}

export class AIError extends Error {
  constructor(
    public code: "no-key" | "unauthorized" | "ollama-unreachable" | "http" | "aborted" | "bad-json",
    message: string,
  ) {
    super(message);
  }
}

export interface ProviderConfig {
  provider: AIProviderId;
  profile: Profile;
  getIdToken: () => Promise<string | null>;
}

const stripThinking = (s: string) => s.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").replace(/^\s+/, "");

async function* ndjson(res: Response, signal?: AbortSignal) {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    while (true) {
      if (signal?.aborted) throw new AIError("aborted", "aborted");
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (line) yield JSON.parse(line) as Record<string, unknown>;
      }
    }
    if (buf.trim()) yield JSON.parse(buf) as Record<string, unknown>;
  } finally {
    reader.releaseLock();
  }
}

/* ───────────── Gemini (through our server route, key stays on the server) ───────────── */
async function geminiChat(cfg: ProviderConfig, req: ChatRequest, json?: { schema: Record<string, unknown> }): Promise<ChatResult> {
  const token = await cfg.getIdToken();
  let res: Response;
  try {
    res = await fetch("/api/ai/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ model: cfg.profile.geminiModel, system: req.system, messages: req.messages, tools: req.tools, json }),
      signal: req.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new AIError("aborted", "aborted");
    throw new AIError("http", (e as Error).message);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}) as Record<string, string>);
    if (res.status === 503 && body.error === "no-key") throw new AIError("no-key", "GEMINI_API_KEY missing");
    if (res.status === 401) throw new AIError("unauthorized", "unauthorized");
    throw new AIError("http", body.message || `HTTP ${res.status}`);
  }
  let text = "";
  const toolCalls: ToolCall[] = [];
  let providerParts: unknown[] | undefined;
  for await (const ev of ndjson(res, req.signal)) {
    if (ev.t === "text") {
      text += String(ev.v ?? "");
      req.onText?.(stripThinking(text));
    } else if (ev.t === "call") {
      toolCalls.push({ id: String(ev.id || newId(8)), name: String(ev.name), args: (ev.args as Record<string, unknown>) ?? {} });
    } else if (ev.t === "parts") {
      providerParts = ev.parts as unknown[];
    } else if (ev.t === "error") {
      throw new AIError("http", String(ev.message ?? "Gemini error"));
    }
  }
  return { text: stripThinking(text), toolCalls, providerParts };
}

/* ───────────── Ollama (called straight from the browser) ───────────── */
function toOllamaMessages(system: string, messages: AgentMessage[]) {
  const out: Record<string, unknown>[] = [{ role: "system", content: system }];
  for (const m of messages) {
    if (m.role === "user") out.push({ role: "user", content: m.content });
    else if (m.role === "assistant")
      out.push({
        role: "assistant",
        content: m.content,
        ...(m.toolCalls?.length ? { tool_calls: m.toolCalls.map((c) => ({ function: { name: c.name, arguments: c.args } })) } : {}),
      });
    else out.push({ role: "tool", content: m.content, tool_name: m.name });
  }
  return out;
}

async function ollamaFetch(cfg: ProviderConfig, body: Record<string, unknown>, signal?: AbortSignal) {
  const url = cfg.profile.ollamaUrl.replace(/\/+$/, "") + "/api/chat";
  const send = (b: Record<string, unknown>) =>
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b), signal });
  let res: Response;
  try {
    res = await send(body);
    // Older models reject the `think` flag — retry without it.
    if (res.status === 400 && "think" in body) {
      const msg = await res.clone().text();
      if (/think/i.test(msg)) {
        const rest = { ...body };
        delete rest.think;
        res = await send(rest);
      }
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new AIError("aborted", "aborted");
    throw new AIError("ollama-unreachable", (e as Error).message);
  }
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    let msg = txt;
    try {
      msg = (JSON.parse(txt) as { error?: string }).error ?? txt;
    } catch {}
    throw new AIError("http", msg || `HTTP ${res.status}`);
  }
  return res;
}

async function ollamaChat(cfg: ProviderConfig, req: ChatRequest): Promise<ChatResult> {
  const res = await ollamaFetch(
    cfg,
    {
      model: cfg.profile.ollamaModel,
      stream: true,
      think: false,
      options: { num_ctx: 8192, temperature: 0.7 },
      messages: toOllamaMessages(req.system, req.messages),
      ...(req.tools?.length
        ? { tools: req.tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } })) }
        : {}),
    },
    req.signal,
  );
  let text = "";
  const toolCalls: ToolCall[] = [];
  for await (const ev of ndjson(res, req.signal)) {
    if (ev.error) throw new AIError("http", String(ev.error));
    const msg = ev.message as { content?: string; tool_calls?: { id?: string; function: { name: string; arguments: unknown } }[] } | undefined;
    if (msg?.content) {
      text += msg.content;
      req.onText?.(stripThinking(text));
    }
    for (const c of msg?.tool_calls ?? []) {
      let args = c.function.arguments;
      if (typeof args === "string") {
        try {
          args = JSON.parse(args);
        } catch {
          args = {};
        }
      }
      toolCalls.push({ id: c.id || newId(8), name: c.function.name, args: (args as Record<string, unknown>) ?? {} });
    }
  }
  return { text: stripThinking(text), toolCalls };
}

/* ───────────── public API ───────────── */
export function chat(cfg: ProviderConfig, req: ChatRequest) {
  return cfg.provider === "ollama" ? ollamaChat(cfg, req) : geminiChat(cfg, req);
}

/** One-shot structured output, validated by the caller. */
export async function completeJSON<T>(
  cfg: ProviderConfig,
  opts: { system: string; prompt: string; schema: Record<string, unknown>; signal?: AbortSignal },
): Promise<T> {
  let raw: string;
  if (cfg.provider === "ollama") {
    const res = await ollamaFetch(
      cfg,
      {
        model: cfg.profile.ollamaModel,
        stream: false,
        think: false,
        format: opts.schema,
        options: { num_ctx: 8192, temperature: 0.6 },
        messages: toOllamaMessages(opts.system, [{ role: "user", content: opts.prompt }]),
      },
      opts.signal,
    );
    const json = (await res.json()) as { message?: { content?: string } };
    raw = json.message?.content ?? "";
  } else {
    const r = await geminiChat(cfg, { system: opts.system, messages: [{ role: "user", content: opts.prompt }], signal: opts.signal }, { schema: opts.schema });
    raw = r.text;
  }
  const cleaned = stripThinking(raw).replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new AIError("bad-json", "The model returned invalid JSON");
  }
}

/** Lists local Ollama models — used by Settings → Test connection. */
export async function listOllamaModels(baseUrl: string) {
  const res = await fetch(baseUrl.replace(/\/+$/, "") + "/api/tags");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { models?: { name: string }[] };
  return (json.models ?? []).map((m) => m.name);
}
