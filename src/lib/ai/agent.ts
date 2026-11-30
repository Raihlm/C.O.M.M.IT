import type { ToolTrace } from "../types";
import { AIError, chat, type AgentMessage, type ProviderConfig } from "./providers";
import { runTool, TOOL_SPECS, type ToolContext } from "./tools";

export type AgentEvent =
  | { type: "text"; text: string }
  | { type: "tool-start"; name: string; args: Record<string, unknown> }
  | { type: "tool-end"; trace: ToolTrace };

const MAX_STEPS = 6;

/** Model ↔ tools loop. Tool calls execute in the browser against the user's own data. */
export async function runAgent({
  cfg,
  system,
  history,
  toolCtx,
  signal,
  onEvent,
}: {
  cfg: ProviderConfig;
  system: string;
  history: AgentMessage[];
  toolCtx: ToolContext;
  signal?: AbortSignal;
  onEvent: (e: AgentEvent) => void;
}): Promise<{ text: string; traces: ToolTrace[] }> {
  const messages = [...history];
  const traces: ToolTrace[] = [];
  let finalText = "";

  for (let step = 0; step < MAX_STEPS; step++) {
    if (signal?.aborted) throw new AIError("aborted", "aborted");
    const res = await chat(cfg, {
      system,
      messages,
      tools: TOOL_SPECS,
      signal,
      onText: (text) => onEvent({ type: "text", text }),
    });
    messages.push({ role: "assistant", content: res.text, toolCalls: res.toolCalls, providerParts: res.providerParts });
    if (res.text) finalText = res.text;
    if (!res.toolCalls.length) break;

    for (const call of res.toolCalls) {
      onEvent({ type: "tool-start", name: call.name, args: call.args });
      let content: string;
      let trace: ToolTrace;
      try {
        const out = await runTool(call.name, call.args, toolCtx);
        content = JSON.stringify(out ?? { ok: true }).slice(0, 12_000);
        trace = { name: call.name, ok: true, summary: summarize(call.name, call.args) };
      } catch (e) {
        content = JSON.stringify({ error: (e as Error).message });
        trace = { name: call.name, ok: false, summary: (e as Error).message };
      }
      traces.push(trace);
      onEvent({ type: "tool-end", trace });
      messages.push({ role: "tool", toolCallId: call.id, name: call.name, content });
    }
    // The next iteration lets the model read the tool results and answer.
    if (step === MAX_STEPS - 1 && !finalText) finalText = "…";
  }
  return { text: finalText, traces };
}

function summarize(name: string, args: Record<string, unknown>) {
  if (name === "createTodoTasks" && Array.isArray(args.tasks)) {
    return (args.tasks as { title?: string }[])
      .map((t) => t.title)
      .filter(Boolean)
      .slice(0, 4)
      .join(" · ");
  }
  if (name === "createLog" || name === "updateKnowledgeNode") return String(args.title ?? args.name ?? "");
  if (name === "addTransaction") return `${args.type} ${args.amount} · ${args.category}`;
  if (name === "remember") return String(args.fact ?? "");
  if (name === "updateTask") return args.done === true ? "✓" : "";
  return "";
}
