"use client";

import { ChevronDown, NotebookPen, Pencil, Plus, Route } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { useQuick } from "@/components/app/quick-actions";
import { Chip, Empty, Meter, Stat } from "@/components/ui/bits";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { useI18n } from "@/lib/prefs";
import type { ActivityLog, Track } from "@/lib/types";
import { useProgressData } from "@/lib/use-domain";
import { cn, fmt, formatDay, groupBy, relativeTime } from "@/lib/utils";
import { Heatmap } from "./heatmap";
import { TrackEditor } from "./track-editor";

export function ProgressView() {
  const { t, locale } = useI18n();
  const p = useProgressData();
  const quick = useQuick();
  const [editor, setEditor] = useState<{ open: boolean; track: Track | null }>({ open: false, track: null });
  const [filter, setFilter] = useState("");

  if (!p.today) return null;
  const trackOf = (id?: string | null) => p.tracks.find((x) => x.id === id);
  const statement = p.logsWeek.length
    ? fmt(t.progress.statement, { n: p.logsWeek.length, t: new Set(p.logsWeek.map((l) => l.trackId).filter(Boolean)).size })
    : t.progress.statementEmpty;
  const logs = filter ? p.logs.filter((l) => l.trackId === filter) : p.logs;
  const byDate = groupBy(logs.slice(0, 120), (l) => l.date);
  const dates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));
  const inactive = p.tracks.filter((x) => x.status !== "active");

  return (
    <>
      <PageHeader
        index="03"
        label={t.progress.label}
        title={statement}
        actions={
          <>
            <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setEditor({ open: true, track: null })}>
              {t.progress.tracks.new}
            </Button>
            <Button variant="primary" icon={<NotebookPen className="size-4" />} onClick={() => quick({ kind: "log" })}>
              {t.progress.logs.new}
            </Button>
          </>
        }
      />

      {/* summary */}
      <Card className="mb-5 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 lg:grid-cols-2">
          <Stat label={t.progress.summary.activeTracks} value={p.activeTracks.length} />
          <Stat label={t.progress.summary.logsWeek} value={p.logsWeek.length} />
          <Stat label={t.progress.summary.streak} value={p.streak} />
          <Stat label={t.progress.summary.lastActivity} value={<span className="text-[17px]">{p.lastActivity ? relativeTime(p.lastActivity, locale) : t.progress.summary.never}</span>} />
        </div>
        <div className="min-w-0">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className="text-[15px] font-semibold text-ink">{t.progress.heatmap.title}</h2>
            <span className="text-[12px] text-ink-3">{t.progress.heatmap.desc}</span>
          </div>
          <div className="overflow-x-auto pb-1">
            <Heatmap counts={p.counts} today={p.today} weeks={22} size={13} />
          </div>
        </div>
      </Card>

      {/* resume */}
      <section className="mb-5">
        <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-ink">
          <Route className="size-4 text-accent-text" /> {t.progress.resume.title}
        </h2>
        {p.activeTracks.length === 0 ? (
          <Empty
            action={
              <Button variant="primary" size="sm" onClick={() => setEditor({ open: true, track: null })}>
                {t.progress.tracks.new}
              </Button>
            }
          >
            {t.progress.tracks.empty}
          </Empty>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {p.activeTracks.map((tr) => (
              <article key={tr.id} className="flex min-w-0 flex-col rounded-[22px] border border-line bg-surface p-5 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Chip tone="outline">{t.progress.tracks.categories[tr.category]}</Chip>
                    <h3 className="mt-2.5 truncate text-[17px] font-semibold tracking-tight text-ink">{tr.name}</h3>
                    {tr.stage && (
                      <p className="mt-0.5 truncate text-[12.5px] text-ink-3">
                        {t.progress.resume.stage}: {tr.stage}
                      </p>
                    )}
                  </div>
                  <IconButton size="sm" label={t.progress.tracks.edit} onClick={() => setEditor({ open: true, track: tr })}>
                    <Pencil className="size-3.5" />
                  </IconButton>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <Meter value={tr.progress ?? 0} max={100} thin />
                  <span className="text-[12px] text-ink-2 tabular">{tr.progress ?? 0}%</span>
                </div>
                {tr.lastCheckpoint && (
                  <div className="mt-4">
                    <p className="micro text-ink-3">{t.progress.resume.last}</p>
                    <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-2">{tr.lastCheckpoint}</p>
                  </div>
                )}
                <div className="mt-4 rounded-2xl border border-accent/25 bg-accent-soft/50 p-3.5">
                  <p className="micro text-accent-text">{t.progress.resume.next}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink">{tr.nextStep || t.progress.resume.noNext}</p>
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <span className="text-[11.5px] text-ink-3">{tr.lastActivityAt ? relativeTime(tr.lastActivityAt, locale) : ""}</span>
                  <Button size="sm" variant="secondary" icon={<NotebookPen className="size-3.5" />} onClick={() => quick({ kind: "log", trackId: tr.id })}>
                    {t.progress.resume.log}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
        {inactive.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {inactive.map((tr) => (
              <button
                key={tr.id}
                onClick={() => setEditor({ open: true, track: tr })}
                className="inline-flex h-8 items-center gap-2 rounded-full border border-line px-3 text-[12.5px] text-ink-2 hover:border-line-strong"
              >
                {tr.name}
                <span className="text-ink-3">· {t.progress.tracks.status[tr.status]}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* timeline */}
      <Card>
        <CardHeader
          title={t.progress.logs.title}
          action={
            <div className="w-48">
              <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="h-9 text-[13px]" aria-label={t.progress.logs.allTracks}>
                <option value="">{t.progress.logs.allTracks}</option>
                {p.tracks.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name}
                  </option>
                ))}
              </Select>
            </div>
          }
        />
        {dates.length === 0 ? (
          <Empty>{t.progress.logs.empty}</Empty>
        ) : (
          <ol className="relative flex flex-col gap-6 border-l border-line pl-6">
            {dates.map((date) => (
              <li key={date} className="relative">
                <span className="absolute -left-[29px] top-1 size-2.5 rounded-full border-2 border-surface bg-accent" aria-hidden />
                <p className="micro mb-2.5 text-ink-3">{formatDay(date, locale, "EEEE, d MMM yyyy")}</p>
                <div className="flex flex-col gap-2">
                  {byDate[date].map((l) => (
                    <LogCard key={l.id} log={l} track={trackOf(l.trackId)} onEdit={() => quick({ kind: "log", log: l })} />
                  ))}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <TrackEditor open={editor.open} track={editor.track} onClose={() => setEditor({ open: false, track: null })} />
    </>
  );
}

function LogCard({ log, track, onEdit }: { log: ActivityLog; track?: Track; onEdit: () => void }) {
  const { t } = useI18n();
  const f = t.progress.logForm;
  const [open, setOpen] = useState(false);
  const rows: [string, string | undefined][] = [
    [f.background, log.background],
    [f.goal, log.goal],
    [f.successCriteria, log.successCriteria],
    [f.did, log.did],
    [f.obstacles, log.obstacles],
    [f.wins, log.wins],
    [f.events, log.events],
    [f.improvements, log.improvements],
  ];
  return (
    <div className="rounded-2xl border border-line bg-surface-2/40">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[14.5px] font-medium text-ink">{log.title}</span>
            {track && <Chip tone="outline">{track.name}</Chip>}
            {log.result && <Chip tone={log.result === "achieved" ? "good" : log.result === "partial" ? "warn" : "bad"}>{f.results[log.result]}</Chip>}
            {log.minutes ? <span className="text-[12px] text-ink-3">{log.minutes} {t.common.minutes}</span> : null}
          </span>
          {log.nextStep && (
            <span className="mt-1.5 block text-[13px] text-ink-2">
              <span className="text-accent-text">→ </span>
              {log.nextStep}
            </span>
          )}
        </span>
        <ChevronDown className={cn("mt-0.5 size-4 shrink-0 text-ink-3 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <dl className="grid gap-3 border-t border-line px-4 py-4 sm:grid-cols-2">
              {rows
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[11.5px] font-medium text-ink-3">{k}</dt>
                    <dd className="mt-0.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-ink-2">{v}</dd>
                  </div>
                ))}
            </dl>
            <div className="flex justify-end px-4 pb-3">
              <Button size="sm" variant="ghost" icon={<Pencil className="size-3.5" />} onClick={onEdit}>
                {t.common.edit}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
