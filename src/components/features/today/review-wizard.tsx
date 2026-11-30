"use client";

import { BatteryLow, Check, Plus, X } from "lucide-react";
import { useCollection, useDoc, useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Chip, ScalePicker } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import type { BatchOp } from "@/lib/data/store";
import { useI18n } from "@/lib/prefs";
import type { DayEntry, Task } from "@/lib/types";
import { useResetOnOpen } from "@/lib/use-form";
import { addDaysKey, cn, fmt, formatDay, newId } from "@/lib/utils";
import { AISuggest } from "./ai-suggest";
import { COL } from "@/lib/data/collections";

type Fate = "carry" | "drop";

interface Draft {
  step: 0 | 1 | 2;
  fates: Record<string, Fate>;
  wins: string;
  obstacles: string;
  events: string;
  improvements: string;
  energy?: number;
  mood?: number;
  newTasks: { key: string; title: string; isMinimum: boolean }[];
  input: string;
  allowances: string[];
  allowanceInput: string;
}

export function ReviewWizard({
  open,
  onClose,
  today,
  tasks,
  day,
}: {
  open: boolean;
  onClose: () => void;
  today: string;
  tasks: Task[];
  day: DayEntry | null;
}) {
  const { t, locale } = useI18n();
  const r = t.today.review;
  const store = useStore();
  const toast = useToast();
  const tomorrow = today ? addDaysKey(today, 1) : "";
  const { data: tomorrowTasks } = useCollection<Task>(tomorrow ? "tasks" : null, { where: [["date", "==", tomorrow]] });
  const tomorrowDay = useDoc<DayEntry>(COL.days, tomorrow || null).data;

  // Tasks already handled by an earlier review stay out of the carry/drop decision.
  const undone = tasks.filter((x) => !x.done && !x.carried && !x.dropped);
  const done = tasks.filter((x) => x.done);
  const minimum = tasks.filter((x) => x.isMinimum);
  const minDone = minimum.filter((x) => x.done).length;

  const [d, setD] = useResetOnOpen<Draft>(open, () => ({
    step: 0,
    fates: Object.fromEntries(undone.map((x) => [x.id, "carry" as Fate])),
    wins: day?.wins ?? "",
    obstacles: day?.obstacles ?? "",
    events: day?.events ?? "",
    improvements: day?.improvements ?? "",
    energy: day?.energy,
    mood: day?.mood,
    newTasks: [],
    input: "",
    allowances: tomorrowDay?.allowances ?? day?.allowances ?? [],
    allowanceInput: "",
  }));
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((s) => ({ ...s, [k]: v }));

  const addNew = (title: string, isMinimum = false) => {
    if (!title.trim()) return;
    setD((s) => ({ ...s, newTasks: [...s.newTasks, { key: newId(6), title: title.trim(), isMinimum }], input: "" }));
  };

  const finish = async () => {
    const ops: BatchOp[] = [];
    const now = Date.now();
    // Unfinished tasks stay on today (so plan vs reality remains honest) and are either
    // copied to tomorrow or marked as let go.
    for (const task of undone) {
      if (d.fates[task.id] === "drop") {
        ops.push({ type: "update", path: "tasks", id: task.id, data: { dropped: true } });
      } else {
        ops.push({ type: "update", path: "tasks", id: task.id, data: { carried: true } });
        const copy: Omit<Task, "id"> = {
          date: tomorrow,
          title: task.title,
          isMinimum: task.isMinimum,
          trackId: task.trackId ?? null,
          note: task.note,
          done: false,
          source: "review",
        };
        ops.push({ type: "set", path: "tasks", id: newId(), data: { ...copy, createdAt: now } });
      }
    }
    for (const nt of d.newTasks) {
      ops.push({
        type: "set",
        path: "tasks",
        id: newId(),
        data: { date: tomorrow, title: nt.title, isMinimum: nt.isMinimum, done: false, source: "review", createdAt: now } satisfies Omit<Task, "id">,
      });
    }
    const review: Partial<DayEntry> = {
      date: today,
      reviewDone: true,
      reviewedAt: now,
      wins: d.wins.trim() || undefined,
      obstacles: d.obstacles.trim() || undefined,
      events: d.events.trim() || undefined,
      improvements: d.improvements.trim() || undefined,
      energy: d.energy,
      mood: d.mood,
      score: minimum.length ? Math.round((minDone / minimum.length) * 100) : undefined,
    };
    ops.push({ type: "set", path: COL.days, id: today, data: review as Record<string, unknown>, merge: true });
    ops.push({ type: "set", path: COL.days, id: tomorrow, data: { date: tomorrow, allowances: d.allowances }, merge: true });
    try {
      await store.batch(ops);
      toast(r.saved, "success");
      onClose();
    } catch {
      /* surfaced by the store */
    }
  };

  const carried = undone.filter((x) => d.fates[x.id] !== "drop");
  const steps = [r.steps.reality, r.steps.reflect, r.steps.tomorrow];

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={r.title}
      description={
        <span className="flex flex-wrap gap-1.5 pt-1">
          {steps.map((s, i) => (
            <button
              key={s}
              type="button"
              onClick={() => set("step", i as Draft["step"])}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-[12px] transition-colors",
                d.step === i ? "border-accent/60 bg-accent-soft text-ink" : "border-line text-ink-3 hover:text-ink-2",
              )}
            >
              <span className="font-mono">{i + 1}</span>
              {s}
            </button>
          ))}
        </span>
      }
      footer={
        <>
          {d.step > 0 && (
            <Button variant="ghost" className="mr-auto" onClick={() => set("step", (d.step - 1) as Draft["step"])}>
              {t.common.back}
            </Button>
          )}
          {d.step < 2 ? (
            <Button variant="primary" onClick={() => set("step", (d.step + 1) as Draft["step"])}>
              {t.common.next}
            </Button>
          ) : (
            <Button variant="primary" onClick={finish}>
              {r.finish}
            </Button>
          )}
        </>
      }
    >
      {d.step === 0 && (
        <div className="flex flex-col gap-5">
          {tasks.length === 0 ? (
            <p className="text-[14px] text-ink-2">{r.nothingPlanned}</p>
          ) : (
            <>
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-4">
                <span className="text-[30px] font-semibold leading-none tracking-tight text-ink tabular">
                  {minDone}/{minimum.length}
                </span>
                <span className="text-[13px] text-ink-2">{t.today.summary.minimum}</span>
              </div>
              {done.length > 0 && (
                <div>
                  <p className="micro mb-2 text-ink-3">{r.doneLabel}</p>
                  <ul className="flex flex-col gap-1.5">
                    {done.map((x) => (
                      <li key={x.id} className="flex items-center gap-2.5 text-[14px] text-ink-2">
                        <Check className="size-4 text-good" /> {x.title}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {undone.length > 0 ? (
                <div>
                  <p className="micro mb-2 text-ink-3">{r.undoneLabel}</p>
                  <ul className="flex flex-col gap-2">
                    {undone.map((x) => (
                      <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5">
                        <span className="flex min-w-0 items-center gap-2 text-[14px] text-ink">
                          <span className="truncate">{x.title}</span>
                          {x.isMinimum && <Chip tone="accent">{t.today.plan.minimum}</Chip>}
                        </span>
                        <span className="flex gap-1">
                          {(["carry", "drop"] as Fate[]).map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => setD((s) => ({ ...s, fates: { ...s.fates, [x.id]: f } }))}
                              className={cn(
                                "h-7 rounded-full border px-3 text-[12px]",
                                d.fates[x.id] === f ? "border-accent/60 bg-accent-soft text-ink" : "border-line text-ink-3",
                              )}
                            >
                              {f === "carry" ? r.carry : r.drop}
                            </button>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-[14px] text-good">{r.allDone}</p>
              )}
            </>
          )}
        </div>
      )}

      {d.step === 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={r.wins}>
            <Textarea rows={3} placeholder={r.winsPh} value={d.wins} onChange={(e) => set("wins", e.target.value)} />
          </Field>
          <Field label={r.obstacles}>
            <Textarea rows={3} placeholder={r.obstaclesPh} value={d.obstacles} onChange={(e) => set("obstacles", e.target.value)} />
          </Field>
          <Field label={r.events} optional>
            <Textarea rows={2} placeholder={r.eventsPh} value={d.events} onChange={(e) => set("events", e.target.value)} />
          </Field>
          <Field label={r.improvements}>
            <Textarea rows={2} placeholder={r.improvementsPh} value={d.improvements} onChange={(e) => set("improvements", e.target.value)} />
          </Field>
          <Field label={r.energy}>
            <ScalePicker value={d.energy} onChange={(v) => set("energy", v)} labels={r.energyLabels} ariaLabel={r.energy} />
          </Field>
          <Field label={r.mood}>
            <ScalePicker value={d.mood} onChange={(v) => set("mood", v)} labels={r.moodLabels} ariaLabel={r.mood} />
          </Field>
        </div>
      )}

      {d.step === 2 && (
        <div className="flex flex-col gap-5">
          <h3 className="text-[15px] font-semibold text-ink">{fmt(r.tomorrowTitle, { date: formatDay(tomorrow, locale, "EEEE, d MMM") })}</h3>
          {d.energy != null && d.energy <= 2 && (
            <p className="flex items-start gap-2.5 rounded-2xl border border-warn/40 bg-warn/10 px-4 py-3 text-[13px] text-ink">
              <BatteryLow className="mt-0.5 size-4 shrink-0 text-warn" /> {r.autopilot}
            </p>
          )}
          <ul className="flex flex-col gap-1.5">
            {tomorrowTasks.map((x) => (
              <li key={x.id} className="flex items-center gap-2.5 rounded-xl bg-surface-2 px-3 py-2 text-[14px] text-ink-2">
                <span className="size-1.5 rounded-full bg-ink-3" /> {x.title}
                {x.isMinimum && <Chip tone="accent">{t.today.plan.minimum}</Chip>}
              </li>
            ))}
            {carried.map((x) => (
              <li key={x.id} className="flex items-center gap-2.5 rounded-xl bg-surface-2 px-3 py-2 text-[14px] text-ink-2">
                <span className="size-1.5 rounded-full bg-accent" /> {x.title}
                {x.isMinimum && <Chip tone="accent">{t.today.plan.minimum}</Chip>}
              </li>
            ))}
            {d.newTasks.map((x) => (
              <li key={x.key} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2 text-[14px] text-ink">
                <button
                  type="button"
                  onClick={() => setD((s) => ({ ...s, newTasks: s.newTasks.map((n) => (n.key === x.key ? { ...n, isMinimum: !n.isMinimum } : n)) }))}
                  className={cn("h-6 rounded-full border px-2 text-[11px]", x.isMinimum ? "border-accent/60 bg-accent-soft text-accent-text" : "border-line text-ink-3")}
                >
                  {t.today.plan.minimum}
                </button>
                <span className="flex-1">{x.title}</span>
                <button type="button" onClick={() => setD((s) => ({ ...s, newTasks: s.newTasks.filter((n) => n.key !== x.key) }))} className="text-ink-3 hover:text-bad" aria-label={t.common.delete}>
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addNew(d.input);
            }}
          >
            <input
              value={d.input}
              onChange={(e) => set("input", e.target.value)}
              placeholder={r.tomorrowPh}
              className="h-10 min-w-0 flex-1 rounded-full border border-line bg-surface-2 px-4 text-[13.5px] text-ink outline-none placeholder:text-ink-3 focus:border-accent/60"
            />
            <Button type="submit" variant="secondary" className="size-10 px-0" aria-label={t.common.add}>
              <Plus className="size-4" />
            </Button>
          </form>
          <AISuggest
            date={tomorrow}
            label={r.suggest}
            note={[d.wins && `wins: ${d.wins}`, d.obstacles && `obstacles: ${d.obstacles}`, d.improvements && `improve: ${d.improvements}`, d.energy && `energy ${d.energy}/5`]
              .filter(Boolean)
              .join(" · ")}
            onAccept={(list) => setD((s) => ({ ...s, newTasks: [...s.newTasks, ...list.map((x) => ({ key: newId(6), ...x }))] }))}
          />
          <div>
            <p className="micro mb-2 text-ink-3">{r.allowancesTomorrow}</p>
            <div className="flex flex-wrap gap-1.5">
              {d.allowances.map((a) => (
                <span key={a} className="inline-flex h-7 items-center gap-1 rounded-full bg-surface-3 pl-3 pr-1.5 text-[12.5px] text-ink-2">
                  {a}
                  <button type="button" onClick={() => set("allowances", d.allowances.filter((x) => x !== a))} className="grid size-5 place-items-center rounded-full hover:bg-surface-2" aria-label={t.common.delete}>
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = d.allowanceInput.trim();
                  if (v && !d.allowances.includes(v)) setD((s) => ({ ...s, allowances: [...s.allowances, v], allowanceInput: "" }));
                }}
              >
                <input
                  value={d.allowanceInput}
                  onChange={(e) => set("allowanceInput", e.target.value)}
                  placeholder={t.today.allowances.placeholder}
                  className="h-7 w-48 rounded-full border border-dashed border-line-strong bg-transparent px-3 text-[12.5px] text-ink outline-none placeholder:text-ink-3 focus:border-accent/60"
                />
              </form>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
