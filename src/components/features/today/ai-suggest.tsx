"use client";

import { Check, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { Chip } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { aiErrorMessage, suggestTasks, useAI } from "@/lib/ai/use-ai";
import { useI18n } from "@/lib/prefs";
import { cn } from "@/lib/utils";

/** "Suggest with AI" → a checklist of proposed tasks the user can accept. */
export function AISuggest({
  date,
  note,
  label,
  onAccept,
}: {
  date: string;
  note?: string;
  label: string;
  onAccept: (tasks: { title: string; isMinimum: boolean }[]) => void;
}) {
  const { t } = useI18n();
  const ai = useAI();
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [items, setItems] = useState<{ title: string; isMinimum: boolean; pick: boolean }[]>([]);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | null>(null);

  const run = async () => {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setState("loading");
    setError("");
    try {
      const res = await suggestTasks(ai, { date, note, signal: ctrl.signal });
      setItems(res.map((r) => ({ ...r, pick: true })));
      setState("done");
    } catch (e) {
      const msg = aiErrorMessage(e, t, ai.profile);
      if (!msg) return;
      setError(msg);
      setState("error");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Button variant="secondary" size="sm" className="self-start" onClick={run} loading={state === "loading"} icon={<Sparkles className="size-3.5 text-accent-text" />}>
        {state === "loading" ? t.today.ai.loading : label}
      </Button>
      {state === "error" && <p className="rounded-xl bg-bad/10 px-3 py-2 text-[12.5px] text-bad">{error}</p>}
      {state === "done" && (
        <div className="rounded-2xl border border-accent/30 bg-accent-soft/40 p-3">
          <p className="micro mb-2 text-accent-text">{t.today.ai.title}</p>
          {items.length === 0 ? (
            <p className="text-[13px] text-ink-2">{t.today.ai.none}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {items.map((it, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, pick: !x.pick } : x)))}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-[13.5px] text-ink hover:bg-surface/60"
                  >
                    <span className={cn("grid size-4.5 shrink-0 place-items-center rounded-md border", it.pick ? "border-accent bg-accent text-accent-ink" : "border-line-strong")}>
                      {it.pick && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    <span className="flex-1">{it.title}</span>
                    {it.isMinimum && <Chip tone="accent">{t.today.plan.minimum}</Chip>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {items.some((x) => x.pick) && (
            <Button
              size="sm"
              variant="primary"
              className="mt-3"
              onClick={() => {
                onAccept(items.filter((x) => x.pick).map(({ title, isMinimum }) => ({ title, isMinimum })));
                setItems([]);
                setState("idle");
              }}
            >
              {t.today.ai.accept}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
