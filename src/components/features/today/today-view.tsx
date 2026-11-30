"use client";

import { ArrowRight, CalendarArrowUp, Moon, NotebookPen, Pencil, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { useQuick } from "@/components/app/quick-actions";
import { useCollection, useDoc, useStore } from "@/components/providers/data-provider";
import { CheckCircle, Chip, Empty, Meter, Stat } from "@/components/ui/bits";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useI18n } from "@/lib/prefs";
import type { ActivityLog, DayEntry, Task, Track } from "@/lib/types";
import { useFinanceData, useTodayData } from "@/lib/use-domain";
import { addDaysKey, cn, fmt, formatDate, formatDay, formatIDR } from "@/lib/utils";
import { AISuggest } from "./ai-suggest";
import { ReviewWizard } from "./review-wizard";
import { COL } from "@/lib/data/collections";

export function TodayView() {
  const { t, locale } = useI18n();
  const store = useStore();
  const quick = useQuick();
  const { today, tasks, done, minimumDone, minimumTotal } = useTodayData();
  const day = useDoc<DayEntry>(COL.days, today || null).data;
  const { data: logsToday } = useCollection<ActivityLog>(today ? COL.logs : null, { where: [["date", "==", today]] });
  const { data: tracks } = useCollection<Track>("tracks");
  const { data: openTasks } = useCollection<Task>("tasks", { where: [["done", "==", false]] });
  const finance = useFinanceData();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftMin, setDraftMin] = useState(false);

  // /today#review opens the evening review directly.
  useEffect(() => {
    if (window.location.hash === "#review") {
      const id = setTimeout(() => setReviewOpen(true), 250);
      return () => clearTimeout(id);
    }
  }, []);

  const overdue = openTasks.filter((x) => today && x.date < today && !x.carried && !x.dropped).sort((a, b) => b.date.localeCompare(a.date));
  const left = minimumTotal - minimumDone;
  const statement = !tasks.length
    ? t.today.statement.empty
    : !minimumTotal
      ? t.today.statement.noMinimum
      : left <= 0
        ? t.today.statement.allDone
        : fmt(t.today.statement.partial, { left });

  const addTask = () => {
    if (!draft.trim() || !today) return;
    store.add<Task>("tasks", { date: today, title: draft.trim(), done: false, isMinimum: draftMin, source: "manual" });
    setDraft("");
  };

  const saveDay = (patch: Partial<DayEntry>) => today && store.set<DayEntry>(COL.days, today, { date: today, ...patch }, { merge: true });
  const trackName = (id?: string | null) => tracks.find((x) => x.id === id)?.name;

  if (!today) return null;

  return (
    <>
      <PageHeader index="02" label={t.today.label} title={formatDay(today, locale, "EEEE, d MMMM")}>
        <p className="mt-2 max-w-xl text-[14px] text-ink-2">{statement}</p>
      </PageHeader>

      {/* summary */}
      <Card className="mb-5 grid grid-cols-2 gap-6 lg:grid-cols-4">
        <div className="flex flex-col gap-2">
          <Stat label={t.today.summary.minimum} value={`${minimumDone}/${minimumTotal}`} />
          <Meter value={minimumDone} max={Math.max(1, minimumTotal)} thin label={t.today.summary.minimum} />
        </div>
        <Stat label={t.today.summary.tasksDone} value={`${done}/${tasks.length}`} />
        <Stat label={t.today.summary.logs} value={logsToday.length} />
        <div className="flex flex-col gap-2">
          <Stat
            label={t.today.summary.spent}
            value={<span className={finance.spentToday > finance.budget ? "text-bad" : undefined}>{formatIDR(finance.spentToday, locale, { compact: true })}</span>}
            sub={`/ ${formatIDR(finance.budget, locale, { compact: true })}`}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          {/* plan */}
          <Card>
            <CardHeader title={t.today.plan.title} description={t.today.plan.minimumHint} />
            {tasks.length === 0 ? (
              <Empty>{t.today.plan.empty}</Empty>
            ) : (
              <ul className="-mx-2 flex flex-col">
                {tasks.map((task) => (
                  <li key={task.id} className="group flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2/60">
                    <CheckCircle
                      checked={task.done}
                      minimum={task.isMinimum}
                      label={task.title}
                      onChange={(v) => store.update<Task>("tasks", task.id, { done: v, doneAt: v ? Date.now() : null })}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-[14.5px]", task.done ? "text-ink-3 line-through" : task.carried || task.dropped ? "text-ink-3" : "text-ink")}>
                        {task.title}
                      </span>
                      {trackName(task.trackId) && <span className="block truncate text-[12px] text-ink-3">{trackName(task.trackId)}</span>}
                    </span>
                    {!task.done && (task.carried || task.dropped) && (
                      <Chip tone="outline">{task.carried ? t.today.plan.carried : t.today.plan.dropped}</Chip>
                    )}
                    <button
                      onClick={() => store.update<Task>("tasks", task.id, { isMinimum: !task.isMinimum })}
                      className={cn(
                        "h-6 shrink-0 rounded-full border px-2.5 text-[11px] font-medium transition-colors",
                        task.isMinimum ? "border-accent/50 bg-accent-soft text-accent-text" : "border-line text-ink-3 opacity-0 group-hover:opacity-100 focus:opacity-100",
                      )}
                      aria-pressed={task.isMinimum}
                    >
                      {t.today.plan.minimum}
                    </button>
                    <span className="flex shrink-0 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      {!task.done && !task.carried && !task.dropped && (
                        <IconButton size="sm" label={t.today.plan.moveTomorrow} onClick={() => store.update<Task>("tasks", task.id, { date: addDaysKey(today, 1) })}>
                          <CalendarArrowUp className="size-4" />
                        </IconButton>
                      )}
                      <IconButton size="sm" label={t.common.edit} onClick={() => quick({ kind: "task", task })}>
                        <Pencil className="size-3.5" />
                      </IconButton>
                      <IconButton size="sm" tone="danger" label={t.common.delete} onClick={() => store.remove("tasks", task.id)}>
                        <Trash2 className="size-3.5" />
                      </IconButton>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <form
              className="mt-4 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                addTask();
              }}
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t.today.plan.placeholder}
                className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface-2 px-4 text-[14px] text-ink outline-none placeholder:text-ink-3 focus:border-accent/60"
              />
              <button
                type="button"
                onClick={() => setDraftMin((v) => !v)}
                aria-pressed={draftMin}
                className={cn(
                  "h-11 shrink-0 rounded-full border px-3.5 text-[12.5px] font-medium transition-colors",
                  draftMin ? "border-accent/60 bg-accent-soft text-accent-text" : "border-line text-ink-3 hover:text-ink-2",
                )}
              >
                {t.today.plan.minimum}
              </button>
              <Button type="submit" variant="primary" className="size-11 px-0" aria-label={t.common.add}>
                <Plus className="size-4" />
              </Button>
            </form>
            <div className="mt-4">
              <AISuggest
                date={today}
                label={t.today.plan.aiPlan}
                onAccept={(list) => list.forEach((x) => store.add<Task>("tasks", { date: today, title: x.title, isMinimum: x.isMinimum, done: false, source: "ai" }))}
              />
            </div>
          </Card>

          {overdue.length > 0 && (
            <Card>
              <CardHeader title={t.today.plan.overdue} />
              <ul className="flex flex-col divide-y divide-line">
                {overdue.slice(0, 8).map((x) => (
                  <li key={x.id} className="flex items-center gap-3 py-2.5">
                    <span className="w-20 shrink-0 text-[12px] text-ink-3">{formatDay(x.date, locale, "d MMM")}</span>
                    <span className="min-w-0 flex-1 truncate text-[14px] text-ink-2">{x.title}</span>
                    <Button size="sm" variant="ghost" icon={<ArrowRight className="size-3.5" />} onClick={() => store.update<Task>("tasks", x.id, { date: today })}>
                      {t.today.plan.bringToday}
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* logs */}
          <Card>
            <CardHeader
              title={t.today.logs.title}
              action={
                <Button size="sm" variant="secondary" icon={<NotebookPen className="size-3.5" />} onClick={() => quick({ kind: "log", date: today })}>
                  {t.today.logs.add}
                </Button>
              }
            />
            {logsToday.length === 0 ? (
              <Empty>{t.today.logs.empty}</Empty>
            ) : (
              <ul className="flex flex-col gap-2">
                {logsToday.map((l) => (
                  <li key={l.id}>
                    <button onClick={() => quick({ kind: "log", log: l })} className="w-full rounded-2xl border border-line bg-surface-2/50 p-4 text-left transition hover:border-line-strong">
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-[14px] font-medium text-ink">{l.title}</span>
                        {l.result && <Chip tone={l.result === "achieved" ? "good" : l.result === "partial" ? "warn" : "bad"}>{t.progress.logForm.results[l.result]}</Chip>}
                      </div>
                      {l.nextStep && (
                        <p className="mt-1.5 text-[13px] text-ink-2">
                          <span className="text-accent-text">→ </span>
                          {l.nextStep}
                        </p>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {/* review */}
          <Card id="review" className="relative overflow-hidden">
            <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-accent/15 blur-3xl" />
            <CardHeader title={t.today.review.title} description={t.today.review.desc} icon={<Moon className="size-4 text-accent-text" />} />
            {day?.reviewDone ? (
              <div className="flex flex-col gap-3">
                {day.reviewedAt && <p className="text-[13px] text-ink-2">{fmt(t.today.review.done, { time: formatDate(day.reviewedAt, locale, "HH:mm") })}</p>}
                <div className="flex flex-wrap gap-1.5">
                  {day.score != null && <Chip tone="accent">{day.score}%</Chip>}
                  {day.energy && <Chip>{t.today.review.energy}: {t.today.review.energyLabels[day.energy - 1]}</Chip>}
                  {day.mood && <Chip>{t.today.review.mood}: {t.today.review.moodLabels[day.mood - 1]}</Chip>}
                </div>
                {day.improvements && <p className="text-[13px] leading-relaxed text-ink-2">“{day.improvements}”</p>}
                <Button variant="secondary" className="self-start" onClick={() => setReviewOpen(true)}>
                  {t.today.review.redo}
                </Button>
              </div>
            ) : (
              <Button variant="primary" className="self-start" onClick={() => setReviewOpen(true)}>
                {t.today.review.start}
              </Button>
            )}
          </Card>

          {/* focus */}
          <Card>
            <CardHeader title={t.today.intention.title} />
            <IntentionBox value={day?.intention ?? ""} onSave={(v) => saveDay({ intention: v })} placeholder={t.today.intention.placeholder} />
          </Card>

          {/* allowances */}
          <Card>
            <CardHeader title={t.today.allowances.title} />
            <Allowances value={day?.allowances ?? []} onChange={(v) => saveDay({ allowances: v })} />
          </Card>
        </div>
      </div>

      <ReviewWizard open={reviewOpen} onClose={() => setReviewOpen(false)} today={today} tasks={tasks} day={day} />
    </>
  );
}

function IntentionBox({ value, onSave, placeholder }: { value: string; onSave: (v: string) => void; placeholder: string }) {
  const [text, setText] = useState(value);
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    setText(value);
  }
  return (
    <textarea
      value={text}
      rows={2}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => text !== value && onSave(text.trim())}
      placeholder={placeholder}
      className="w-full resize-none rounded-xl border border-transparent bg-transparent p-0 text-[18px] font-medium leading-snug tracking-tight text-ink outline-none placeholder:text-ink-3 focus:border-transparent"
    />
  );
}

function Allowances({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { t } = useI18n();
  const [input, setInput] = useState("");
  return (
    <div className="flex flex-col gap-3">
      {value.length === 0 && <p className="text-[13px] leading-relaxed text-ink-3">{t.today.allowances.empty}</p>}
      <div className="flex flex-wrap gap-1.5">
        {value.map((a) => (
          <span key={a} className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-3 pl-3.5 pr-1.5 text-[13px] text-ink">
            {a}
            <button onClick={() => onChange(value.filter((x) => x !== a))} className="grid size-5 place-items-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-ink" aria-label={t.common.delete}>
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const v = input.trim();
          if (v && !value.includes(v)) onChange([...value, v]);
          setInput("");
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.today.allowances.placeholder}
          className="h-10 w-full rounded-full border border-dashed border-line-strong bg-transparent px-4 text-[13px] text-ink outline-none placeholder:text-ink-3 focus:border-accent/60"
        />
      </form>
    </div>
  );
}
