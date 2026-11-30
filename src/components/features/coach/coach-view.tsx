"use client";

import { ArrowUp, Bot, CircleCheck, CircleX, LoaderCircle, MessageSquarePlus, Square, Trash2, Wrench } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { COACH_PROMPT_KEY } from "@/components/features/dashboard/dashboard-view";
import { useCollection, useProfile, useStore } from "@/components/providers/data-provider";
import { Segmented } from "@/components/ui/bits";
import { Button, IconButton } from "@/components/ui/button";
import { runAgent } from "@/lib/ai/agent";
import { buildSystemPrompt } from "@/lib/ai/persona";
import type { AgentMessage } from "@/lib/ai/providers";
import { aiErrorMessage, useAI } from "@/lib/ai/use-ai";
import { useI18n } from "@/lib/prefs";
import { PERSONAS, type AIProviderId, type ChatMessageDoc, type ChatThread, type Persona, type ToolTrace } from "@/lib/types";
import { cn, relativeTime } from "@/lib/utils";
import { Markdown } from "./markdown";
import { COL, messagesPath } from "@/lib/data/collections";


interface Pending {
  text: string;
  tools: ToolTrace[];
  running: string | null;
}

export function CoachView() {
  const { t, locale } = useI18n();
  const store = useStore();
  const ai = useAI();
  const { profile } = useProfile();
  const { data: threads } = useCollection<ChatThread>(COL.chats, { orderBy: ["updatedAt", "desc"], limit: 60 });
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = threads.find((x) => x.id === activeId) ?? null;
  const { data: messages } = useCollection<ChatMessageDoc>(activeId ? messagesPath(activeId) : null, { orderBy: ["createdAt", "asc"] });
  // Persona/engine follow the open thread (or the profile defaults) unless changed here.
  const [override, setOverride] = useState<{ persona?: Persona; provider?: AIProviderId }>({});
  const persona = override.persona ?? active?.persona ?? profile.persona;
  const provider = override.provider ?? active?.provider ?? profile.aiProvider;
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sentInitial = useRef(false);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, pending?.text, pending?.tools.length]);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || pending) return;
      setError(null);
      setInput("");
      let threadId = activeId;
      if (!threadId) {
        threadId = store.add<ChatThread>(COL.chats, { title: text.slice(0, 60), persona, provider, lastMessage: text.slice(0, 120) });
        setActiveId(threadId);
      }
      const path = messagesPath(threadId);
      store.add<ChatMessageDoc>(path, { role: "user", content: text });

      const history: AgentMessage[] = [
        ...(activeId ? messages : [])
          .filter((m) => !m.error && m.content)
          .slice(-20)
          .map((m) => ({ role: m.role, content: m.content }) as AgentMessage),
        { role: "user", content: text },
      ];

      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setPending({ text: "", tools: [], running: null });
      let latest = "";
      const traces: ToolTrace[] = [];
      try {
        const res = await runAgent({
          cfg: ai.cfg(provider),
          system: buildSystemPrompt({ profile, persona, locale }),
          history,
          toolCtx: ai.toolCtx,
          signal: ctrl.signal,
          onEvent: (e) => {
            if (e.type === "text") {
              latest = e.text;
              setPending((p) => (p ? { ...p, text: e.text } : p));
            } else if (e.type === "tool-start") setPending((p) => (p ? { ...p, running: e.name, text: "" } : p));
            else {
              traces.push(e.trace);
              setPending((p) => (p ? { ...p, running: null, tools: [...p.tools, e.trace] } : p));
            }
          },
        });
        const content = res.text || latest || "…";
        store.add<ChatMessageDoc>(path, { role: "assistant", content, tools: res.traces });
        store.update<ChatThread>(COL.chats, threadId, { lastMessage: content.slice(0, 120), persona, provider });
      } catch (e) {
        if (latest) store.add<ChatMessageDoc>(path, { role: "assistant", content: latest, tools: traces });
        const msg = aiErrorMessage(e, t, { ...profile, aiProvider: provider });
        if (msg) setError(msg);
      } finally {
        setPending(null);
        abortRef.current = null;
        inputRef.current?.focus();
      }
    },
    [activeId, ai, locale, messages, pending, persona, profile, provider, store, t],
  );

  // Prompt handed over from another page (dashboard, knowledge audit, goals…).
  useEffect(() => {
    if (sentInitial.current) return;
    sentInitial.current = true;
    let prompt: string | null = null;
    try {
      prompt = sessionStorage.getItem(COACH_PROMPT_KEY);
      sessionStorage.removeItem(COACH_PROMPT_KEY);
    } catch {}
    if (prompt) {
      const id = setTimeout(() => void send(prompt!), 50);
      return () => clearTimeout(id);
    }
  }, [send]);

  const newChat = () => {
    abortRef.current?.abort();
    setActiveId(null);
    setOverride({});
    setError(null);
    inputRef.current?.focus();
  };

  const deleteThread = async (id: string) => {
    if (!confirm(t.common.confirmDelete)) return;
    const msgs = await store.list<ChatMessageDoc>(messagesPath(id));
    await store.batch([...msgs.map((m) => ({ type: "delete" as const, path: messagesPath(id), id: m.id })), { type: "delete", path: COL.chats, id }]);
    if (activeId === id) newChat();
  };

  const toolLabel = (name: string) => t.coach.tools[name as keyof typeof t.coach.tools] ?? name;
  const empty = !activeId && !pending;

  return (
    <div className="grid h-[calc(100dvh-56px-20px-96px)] min-h-[560px] gap-5 lg:h-[calc(100dvh-36px-96px)] lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* threads */}
      <aside className="hidden min-h-0 flex-col rounded-[24px] border border-line bg-surface p-3 lg:flex">
        <Button variant="secondary" className="mb-3 w-full" icon={<MessageSquarePlus className="size-4" />} onClick={newChat}>
          {t.coach.newChat}
        </Button>
        <p className="micro mb-2 px-2 text-ink-3">{t.coach.threads}</p>
        <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
          {threads.map((th) => (
            <li key={th.id} className="group relative">
              <button
                onClick={() => {
                  setActiveId(th.id);
                  setOverride({});
                  setError(null);
                }}
                className={cn(
                  "w-full rounded-xl px-3 py-2.5 pr-9 text-left transition-colors",
                  th.id === activeId ? "bg-surface-2 text-ink" : "text-ink-2 hover:bg-surface-2/60",
                )}
              >
                <span className="block truncate text-[13px] font-medium">{th.title}</span>
                <span className="block truncate text-[11.5px] text-ink-3">
                  {t.coach.personas[th.persona]?.name} · {th.updatedAt ? relativeTime(th.updatedAt, locale) : ""}
                </span>
              </button>
              <button
                onClick={() => deleteThread(th.id)}
                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-ink-3 opacity-0 transition hover:text-bad group-hover:opacity-100 focus:opacity-100"
                aria-label={t.coach.deleteChat}
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* chat */}
      <section className="flex min-h-0 flex-col overflow-hidden rounded-[24px] border border-line bg-surface">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="micro text-accent-text">06</span>
            <h1 className="truncate text-[15px] font-semibold text-ink">{active?.title ?? t.coach.label}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              size="sm"
              value={persona}
              onChange={(v) => {
                setOverride((o) => ({ ...o, persona: v }));
                if (activeId) store.update<ChatThread>(COL.chats, activeId, { persona: v });
              }}
              options={PERSONAS.map((p) => ({ value: p, label: t.coach.personas[p].name }))}
              ariaLabel={t.coach.persona}
            />
            <Segmented
              size="sm"
              value={provider}
              onChange={(v) => {
                setOverride((o) => ({ ...o, provider: v }));
                if (activeId) store.update<ChatThread>(COL.chats, activeId, { provider: v });
              }}
              options={[
                { value: "gemini", label: "Gemini" },
                { value: "ollama", label: "Ollama" },
              ]}
              ariaLabel={t.coach.provider}
            />
            <IconButton size="sm" label={t.coach.newChat} onClick={newChat} className="lg:hidden">
              <MessageSquarePlus className="size-4" />
            </IconButton>
          </div>
        </header>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
          {empty ? (
            <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center gap-5 text-center">
              <div className="grid size-14 place-items-center rounded-2xl bg-surface-2 ring-1 ring-line">
                <LogoMark className="size-7 text-ink" />
              </div>
              <div>
                <p className="text-[17px] font-medium text-ink">{t.coach.personas[persona].name}</p>
                <p className="mt-1 text-[13.5px] text-ink-2">{t.coach.personas[persona].desc}</p>
                <p className="mt-3 text-[13px] text-ink-3">{t.coach.empty}</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {t.coach.suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="rounded-full border border-line bg-surface-2 px-3.5 py-2 text-[13px] text-ink-2 transition hover:border-accent/50 hover:bg-accent-soft hover:text-ink"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-5">
              {messages.map((m) => (
                <MessageBubble key={m.id} role={m.role} content={m.content} tools={m.tools} toolLabel={toolLabel} />
              ))}
              {pending && (
                <MessageBubble
                  role="assistant"
                  content={pending.text}
                  tools={pending.tools}
                  running={pending.running ? toolLabel(pending.running) : null}
                  toolLabel={toolLabel}
                  streaming
                />
              )}
              {error && (
                <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-bad/30 bg-bad/10 px-4 py-3 text-[13.5px] text-ink">
                  <CircleX className="mt-0.5 size-4 shrink-0 text-bad" />
                  <span className="flex-1">{error}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <form
          className="border-t border-line p-3 sm:p-4"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-[22px] border border-line bg-surface-2 p-2 transition-colors focus-within:border-accent/60">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              placeholder={t.coach.placeholder}
              className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2.5 text-[14.5px] text-ink outline-none placeholder:text-ink-3 [field-sizing:content]"
            />
            {pending ? (
              <button type="button" onClick={() => abortRef.current?.abort()} className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-bg" aria-label={t.coach.stop}>
                <Square className="size-3.5" fill="currentColor" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition disabled:opacity-40"
                aria-label={t.coach.send}
              >
                <ArrowUp className="size-4" />
              </button>
            )}
          </div>
          <p className="mx-auto mt-2 max-w-3xl px-2 text-[11.5px] text-ink-3">{t.coach.disclaimer}</p>
        </form>
      </section>
    </div>
  );
}

function MessageBubble({
  role,
  content,
  tools,
  running,
  streaming,
  toolLabel,
}: {
  role: "user" | "assistant";
  content: string;
  tools?: ToolTrace[];
  running?: string | null;
  streaming?: boolean;
  toolLabel: (name: string) => string;
}) {
  const { t } = useI18n();
  if (role === "user") {
    return (
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-[20px] rounded-br-md bg-accent-soft px-4 py-3 text-[14.5px] leading-relaxed text-ink ring-1 ring-accent/20">
        {content}
      </motion.div>
    );
  }
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex max-w-[92%] gap-3">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-2">
        <Bot className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        {(tools?.length || running) && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {tools?.map((tr, i) => (
              <span
                key={i}
                title={tr.summary}
                className={cn(
                  "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11.5px]",
                  tr.ok ? "bg-surface-2 text-ink-2 ring-1 ring-line" : "bg-bad/10 text-bad",
                )}
              >
                {tr.ok ? <CircleCheck className="size-3 text-good" /> : <CircleX className="size-3" />}
                {toolLabel(tr.name)}
                {tr.summary && tr.ok ? <span className="max-w-[180px] truncate text-ink-3">· {tr.summary}</span> : null}
              </span>
            ))}
            <AnimatePresence>
              {running && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex h-6 items-center gap-1.5 rounded-full bg-accent-soft px-2.5 text-[11.5px] text-accent-text">
                  <Wrench className="size-3" />
                  {running}
                  <LoaderCircle className="size-3 animate-spin" />
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        )}
        <div className="rounded-[20px] rounded-tl-md bg-surface-2 px-4 py-3 text-ink">
          {content ? (
            <Markdown>{content}</Markdown>
          ) : streaming ? (
            <span className="inline-flex items-center gap-2 text-[13.5px] text-ink-3">
              <LoaderCircle className="size-3.5 animate-spin" /> {t.coach.thinking}
            </span>
          ) : null}
          {streaming && content && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-[caret_1s_steps(1)_infinite] bg-accent" />}
        </div>
      </div>
    </motion.div>
  );
}
