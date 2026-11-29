"use client";

import {
  ArrowRight,
  Bot,
  BrainCircuit,
  CalendarCheck,
  ChevronRight,
  Flame,
  Moon,
  NotebookPen,
  Plus,
  Route,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { useQuick } from "@/components/app/quick-actions";
import { Heatmap } from "@/components/features/progress/heatmap";
import { OrbitHub, type OrbitNode } from "@/components/orbit/orbit-hub";
import { useProfile, useStore } from "@/components/providers/data-provider";
import { CheckCircle, Chip, Meter } from "@/components/ui/bits";
import { Button, ButtonLink } from "@/components/ui/button";
import { Micro } from "@/components/ui/card";
import { useHour } from "@/lib/hooks";
import { useI18n } from "@/lib/prefs";
import type { Task } from "@/lib/types";
import { useFinanceData, useKnowledgeData, useProgressData, useTodayData } from "@/lib/use-domain";
import { cn, fmt, formatDay, formatIDR, greetingKey, relativeTime } from "@/lib/utils";
import { StarterDialog } from "./starter-dialog";

type ModuleId = "today" | "progress" | "knowledge" | "finance" | "goals" | "coach";
type Selection = ModuleId | "overview";

const ICONS: Record<ModuleId, typeof CalendarCheck> = {
  today: CalendarCheck,
  progress: Route,
  knowledge: BrainCircuit,
  finance: Wallet,
  goals: Target,
  coach: Bot,
};

export const COACH_PROMPT_KEY = "commit:coach-prompt";

export function DashboardView() {
  const { t, locale } = useI18n();
  const { profile, updateProfile } = useProfile();
  const hour = useHour();
  const today = useTodayData();
  const progress = useProgressData();
  const knowledge = useKnowledgeData();
  const finance = useFinanceData();
  const [selected, setSelected] = useState<Selection>("overview");
  const [starter, setStarter] = useState(false);

  const name = profile.displayName?.split(" ")[0] || "";
  const greeting = t.greeting[greetingKey(hour)];
  const items = t.landing.modules.items;
  const showOnboarding =
    !profile.onboarded && !progress.loading && !finance.loading && progress.tracks.length === 0 && today.tasks.length === 0 && finance.accounts.length === 0;

  const topGoal = finance.goalRows[0];
  const nodes: OrbitNode[] = [
    {
      id: "today",
      label: items.today.name,
      sub: today.minimumTotal ? `${today.minimumDone}/${today.minimumTotal} min` : `${today.done}/${today.tasks.length}`,
      icon: <CalendarCheck className="size-3.5" />,
      alert: hour >= 18 && today.minimumDone < today.minimumTotal,
    },
    {
      id: "progress",
      label: items.progress.name,
      sub: fmt(t.progress.tracks.logsCount, { n: progress.logsWeek.length }),
      icon: <Route className="size-3.5" />,
    },
    {
      id: "knowledge",
      label: items.knowledge.name,
      sub: knowledge.due.length ? fmt(t.dashboard.panels.knowledge.due, { n: knowledge.due.length }).split(" ").slice(0, 2).join(" ") : `${knowledge.topics.length} ${t.knowledge.summary.topics.toLowerCase()}`,
      icon: <BrainCircuit className="size-3.5" />,
      alert: knowledge.due.length > 0,
    },
    {
      id: "finance",
      label: items.finance.name,
      sub: `${formatIDR(finance.spentToday, locale, { compact: true })} / ${formatIDR(finance.budget, locale, { compact: true })}`,
      icon: <Wallet className="size-3.5" />,
      alert: finance.spentToday > finance.budget,
    },
    {
      id: "goals",
      label: items.goals.name,
      sub: topGoal ? `${Math.round(topGoal.pct * 100)}%` : "—",
      icon: <Target className="size-3.5" />,
    },
    {
      id: "coach",
      label: items.coach.name,
      sub: t.coach.personas[profile.persona].name,
      icon: <Bot className="size-3.5" />,
    },
  ];

  const open = today.tasks.filter((x) => !x.done && !x.carried && !x.dropped);
  const nextUp =
    open.find((x) => x.isMinimum)?.title ??
    open[0]?.title ??
    progress.activeTracks.find((x) => x.nextStep)?.nextStep ??
    t.dashboard.strip.nothing;

  return (
    <>
      <PageHeader
        index="01"
        label={t.dashboard.label}
        title={fmt(t.dashboard.title, { greeting, name: name || "👋" })}
        actions={
          <>
            <Chip tone="accent" icon={<Flame className="size-3.5" />}>
              {fmt(t.dashboard.streak, { n: progress.streak })}
            </Chip>
            {today.today && <Chip tone="outline">{formatDay(today.today, locale, "EEEE, d MMM")}</Chip>}
          </>
        }
      >
        <p className="mt-2 text-[14px] text-ink-2">{t.dashboard.subtitle}</p>
      </PageHeader>

      {showOnboarding && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative mb-5 overflow-hidden rounded-[24px] border border-accent/30 bg-[radial-gradient(120%_140%_at_0%_0%,rgba(255,106,26,0.22),transparent_55%)] p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <h2 className="flex items-center gap-2 text-[17px] font-semibold text-ink">
                <Sparkles className="size-4 text-accent-text" /> {t.dashboard.onboarding.title}
              </h2>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">{t.dashboard.onboarding.desc}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="ghost" onClick={() => updateProfile({ onboarded: true })}>
                {t.dashboard.onboarding.skip}
              </Button>
              <Button variant="primary" onClick={() => setStarter(true)}>
                {t.dashboard.onboarding.cta}
              </Button>
            </div>
          </div>
        </motion.div>
      )}
      <StarterDialog open={starter} onClose={() => setStarter(false)} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* orbit stage */}
        <section className="relative overflow-hidden rounded-[28px] border border-line bg-surface">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_52%,var(--accent-soft),transparent_58%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:radial-gradient(var(--line-strong)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(circle_at_center,black,transparent_75%)]" />
          <div className="relative flex items-start justify-between p-5 sm:p-6">
            <div>
              <Micro className="block text-ink-2">C.O.M.M.IT</Micro>
              <Micro className="block">{t.dashboard.label}</Micro>
            </div>
            <div className="text-right">
              <Micro className="block text-ink-2">{today.today ? formatDay(today.today, locale, "EEE d MMM") : ""}</Micro>
              <Micro className="block">{fmt(t.dashboard.streak, { n: progress.streak })}</Micro>
            </div>
          </div>
          <div className="relative -mt-6 px-3 pb-4 sm:-mt-10 sm:px-8">
            <OrbitHub
              nodes={nodes}
              selected={selected === "overview" ? null : selected}
              onSelect={(id) => setSelected((s) => (s === id ? "overview" : (id as ModuleId)))}
              onCenterClick={() => setSelected("overview")}
              centerActive={selected === "overview"}
              cubeSize={92}
              centerLabel={
                <div className="flex flex-col items-center">
                  <span className="text-[26px] font-semibold leading-none tracking-tight text-ink tabular">
                    {today.minimumDone}
                    <span className="text-ink-3">/{today.minimumTotal || 0}</span>
                  </span>
                  <span className="mt-1 text-[11px] text-ink-3">{t.dashboard.coreHint}</span>
                </div>
              }
            />
          </div>
          <div className="relative flex items-end justify-between px-5 pb-5 sm:px-6">
            <Micro>{t.landing.hero.metaLeft}</Micro>
            <Micro className="hidden sm:block">{t.dashboard.core}</Micro>
          </div>
        </section>

        {/* module panel */}
        <section className="relative min-h-[420px] overflow-hidden rounded-[28px] border border-line bg-surface p-5 sm:p-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={selected}
              initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
              transition={{ duration: 0.28 }}
              className="flex h-full flex-col"
            >
              {selected === "overview" && <OverviewPanel onSelect={setSelected} />}
              {selected === "today" && <TodayPanel hour={hour} />}
              {selected === "progress" && <ProgressPanel />}
              {selected === "knowledge" && <KnowledgePanel />}
              {selected === "finance" && <FinancePanel />}
              {selected === "goals" && <GoalsPanel />}
              {selected === "coach" && <CoachPanel />}
            </motion.div>
          </AnimatePresence>
        </section>
      </div>

      {/* quick strip */}
      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[22px] border border-line bg-line md:grid-cols-4">
        <StripCell label={t.dashboard.strip.tasks} value={`${today.done}/${today.tasks.length}`} />
        <StripCell
          label={t.dashboard.strip.spent}
          value={formatIDR(finance.spentToday, locale, { compact: true })}
          tone={finance.spentToday > finance.budget ? "bad" : undefined}
        />
        <StripCell label={t.dashboard.strip.streak} value={`${progress.streak} ${t.dashboard.strip.days}`} />
        <StripCell label={t.dashboard.strip.next} value={nextUp} small />
      </div>
    </>
  );
}

function StripCell({ label, value, tone, small }: { label: string; value: string; tone?: "bad"; small?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-surface px-5 py-4">
      <span className="micro text-ink-3">{label}</span>
      <span className={cn("truncate font-medium tracking-tight", small ? "text-[14px] text-ink" : "text-[20px]", tone === "bad" ? "text-bad" : "text-ink")}>{value}</span>
    </div>
  );
}

/* ───────────── panels ───────────── */
function PanelHead({ id, title, href, cta }: { id: ModuleId; title: string; href: string; cta: string }) {
  const Icon = ICONS[id];
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-3 text-[22px] font-medium tracking-[-0.02em] text-ink">
        <span className="grid size-9 place-items-center rounded-full bg-accent text-accent-ink">
          <Icon className="size-4" />
        </span>
        {title}
      </h2>
      <Link href={href} className="group inline-flex items-center gap-1 text-[13px] text-ink-2 transition hover:text-ink">
        {cta}
        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}

function OverviewPanel({ onSelect }: { onSelect: (s: Selection) => void }) {
  const { t, locale } = useI18n();
  const { profile } = useProfile();
  const today = useTodayData();
  const progress = useProgressData();
  const knowledge = useKnowledgeData();
  const finance = useFinanceData();
  const items = t.landing.modules.items;
  const rows: { id: ModuleId; summary: string }[] = [
    { id: "today", summary: fmt(t.dashboard.panels.today.minimumDone, { done: today.minimumDone, total: today.minimumTotal }) },
    { id: "progress", summary: progress.activeTracks[0]?.nextStep ? `${progress.activeTracks[0].name} → ${progress.activeTracks[0].nextStep}` : fmt(t.progress.tracks.logsCount, { n: progress.logsWeek.length }) },
    { id: "knowledge", summary: fmt(t.dashboard.panels.knowledge.minutesWeek, { n: knowledge.minutesWeek }) },
    { id: "finance", summary: `${t.dashboard.panels.finance.netWorth}: ${formatIDR(finance.portfolio.netWorth, locale, { compact: true })}` },
    { id: "goals", summary: finance.goalRows[0] ? `${finance.goalRows[0].goal.title} · ${Math.round(finance.goalRows[0].pct * 100)}%` : t.dashboard.panels.goals.empty },
    { id: "coach", summary: t.coach.personas[profile.persona].desc },
  ];
  return (
    <>
      <div className="mb-5">
        <h2 className="text-[22px] font-medium tracking-[-0.02em] text-ink">{t.dashboard.overview}</h2>
        <p className="mt-1 text-[13.5px] text-ink-2">{t.dashboard.overviewDesc}</p>
      </div>
      <ul className="-mx-2 flex flex-col">
        {rows.map((r) => {
          const Icon = ICONS[r.id];
          return (
            <li key={r.id}>
              <button
                onClick={() => onSelect(r.id)}
                className="group flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-colors hover:bg-surface-2"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-3 text-ink-2 group-hover:text-accent-text">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium text-ink">{items[r.id].name}</span>
                  <span className="block truncate text-[12.5px] text-ink-3">{r.summary}</span>
                </span>
                <ChevronRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" />
              </button>
            </li>
          );
        })}
      </ul>
      {progress.today && (
        <div className="mt-auto overflow-x-auto pt-6">
          <Heatmap counts={progress.counts} today={progress.today} weeks={18} size={11} gap={3} />
        </div>
      )}
    </>
  );
}

function TaskRow({ task }: { task: Task }) {
  const store = useStore();
  const { t } = useI18n();
  return (
    <li className="flex items-center gap-3 py-2">
      <CheckCircle
        checked={task.done}
        minimum={task.isMinimum}
        label={task.title}
        onChange={(done) => store.update<Task>("tasks", task.id, { done, doneAt: done ? Date.now() : null })}
      />
      <span className={cn("min-w-0 flex-1 truncate text-[14px]", task.done ? "text-ink-3 line-through" : "text-ink")}>{task.title}</span>
      {task.isMinimum && <Chip tone="accent">{t.today.plan.minimum}</Chip>}
    </li>
  );
}

function TodayPanel({ hour }: { hour: number }) {
  const { t } = useI18n();
  const today = useTodayData();
  const store = useStore();
  const [draft, setDraft] = useState("");
  const p = t.dashboard.panels.today;
  const add = () => {
    if (!draft.trim() || !today.today) return;
    store.add<Task>("tasks", { date: today.today, title: draft.trim(), done: false, isMinimum: false, source: "manual" });
    setDraft("");
  };
  return (
    <>
      <PanelHead id="today" title={t.landing.modules.items.today.name} href="/today" cta={p.open} />
      <div className="mb-2 flex items-center justify-between text-[13px] text-ink-2">
        <span>{fmt(p.minimumDone, { done: today.minimumDone, total: today.minimumTotal })}</span>
        <span className="tabular text-ink-3">
          {today.done}/{today.tasks.length}
        </span>
      </div>
      <Meter value={today.minimumDone} max={Math.max(1, today.minimumTotal)} label={t.today.summary.minimum} />
      {today.tasks.length ? (
        <ul className="mt-3 divide-y divide-line">
          {today.tasks.slice(0, 6).map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-[13.5px] text-ink-3">{p.empty}</p>
      )}
      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t.today.plan.placeholder}
          className="h-10 min-w-0 flex-1 rounded-full border border-line bg-surface-2 px-4 text-[13.5px] text-ink outline-none placeholder:text-ink-3 focus:border-accent/60"
        />
        <Button type="submit" size="sm" variant="secondary" className="h-10 w-10 px-0" aria-label={t.common.add}>
          <Plus className="size-4" />
        </Button>
      </form>
      {hour >= 18 && (
        <ButtonLink href="/today#review" variant="primary" className="mt-auto self-start" icon={<Moon className="size-4" />}>
          {p.reviewCta}
        </ButtonLink>
      )}
    </>
  );
}

function ProgressPanel() {
  const { t, locale } = useI18n();
  const progress = useProgressData();
  const quick = useQuick();
  const p = t.dashboard.panels.progress;
  return (
    <>
      <PanelHead id="progress" title={p.title} href="/progress" cta={p.open} />
      {progress.activeTracks.length === 0 ? (
        <p className="text-[13.5px] text-ink-3">{p.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {progress.activeTracks.slice(0, 3).map((tr) => (
            <li key={tr.id} className="rounded-2xl border border-line bg-surface-2/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-[14px] font-medium text-ink">{tr.name}</span>
                <span className="text-[12px] text-ink-3 tabular">{tr.progress ?? 0}%</span>
              </div>
              {tr.stage && <p className="mt-0.5 truncate text-[12.5px] text-ink-3">{tr.stage}</p>}
              <Meter value={tr.progress ?? 0} max={100} thin className="mt-2.5" />
              <p className="mt-3 text-[13px] leading-relaxed text-ink-2">
                <span className="font-medium text-accent-text">{p.next} → </span>
                {tr.nextStep || t.progress.resume.noNext}
              </p>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[11.5px] text-ink-3">{tr.lastActivityAt ? fmt(p.lastActive, { time: relativeTime(tr.lastActivityAt, locale) }) : ""}</span>
                <Button size="sm" variant="ghost" icon={<NotebookPen className="size-3.5" />} onClick={() => quick({ kind: "log", trackId: tr.id })}>
                  {p.logCta}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function KnowledgePanel() {
  const { t } = useI18n();
  const k = useKnowledgeData();
  const p = t.dashboard.panels.knowledge;
  const learning = k.topics.filter((x) => x.status === "learning" || x.status === "review").slice(0, 5);
  return (
    <>
      <PanelHead id="knowledge" title={p.title} href="/knowledge" cta={p.open} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip tone={k.due.length ? "accent" : "default"}>{fmt(p.due, { n: k.due.length })}</Chip>
        <Chip>{fmt(p.minutesWeek, { n: k.minutesWeek })}</Chip>
      </div>
      {learning.length === 0 ? (
        <p className="text-[13.5px] text-ink-3">{p.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {learning.map((tp) => (
            <li key={tp.id}>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-[14px] text-ink">{tp.name}</span>
                <span className="shrink-0 text-[12px] text-ink-3">{t.knowledge.levels[tp.level]}</span>
              </div>
              <div className="mt-1.5 flex gap-1" aria-hidden>
                {[1, 2, 3, 4, 5].map((l) => (
                  <span key={l} className={cn("h-1.5 flex-1 rounded-full", l <= tp.level ? "bg-accent" : "bg-track")} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      {k.courses[0] && (
        <div className="mt-auto pt-6">
          {k.courses.slice(0, 2).map((c) => (
            <div key={c.id} className="mb-2.5">
              <div className="flex justify-between text-[12.5px] text-ink-2">
                <span className="truncate">{c.name}</span>
                <span className="tabular text-ink-3">{fmt(t.knowledge.courses.units, { done: c.doneUnits, total: c.totalUnits })}</span>
              </div>
              <Meter value={c.doneUnits} max={Math.max(1, c.totalUnits)} thin className="mt-1.5" />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function FinancePanel() {
  const { t, locale } = useI18n();
  const f = useFinanceData();
  const quick = useQuick();
  const p = t.dashboard.panels.finance;
  const over = f.spentToday > f.budget;
  return (
    <>
      <PanelHead id="finance" title={t.landing.modules.items.finance.name} href="/finance" cta={p.open} />
      <div className="rounded-2xl border border-line bg-surface-2/60 p-4">
        <div className="text-[12.5px] text-ink-2">{p.spentToday}</div>
        <div className={cn("mt-1 text-[32px] font-semibold leading-none tracking-tight", over ? "text-bad" : "text-ink")}>{formatIDR(f.spentToday, locale)}</div>
        <div className="mt-1 text-[12.5px] text-ink-3">{fmt(p.ofBudget, { budget: formatIDR(f.budget, locale) })}</div>
        <Meter value={f.spentToday} max={Math.max(1, f.budget)} tone="auto" className="mt-3" label={p.spentToday} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-line p-4">
          <dt className="text-[12px] text-ink-3">{p.netMonth}</dt>
          <dd className={cn("mt-1 text-[18px] font-semibold tracking-tight", f.totals.net < 0 ? "text-bad" : "text-ink")}>
            {formatIDR(f.totals.net, locale, { compact: true, sign: true })}
          </dd>
        </div>
        <div className="rounded-2xl border border-line p-4">
          <dt className="text-[12px] text-ink-3">{p.netWorth}</dt>
          <dd className={cn("mt-1 text-[18px] font-semibold tracking-tight", f.portfolio.netWorth < 0 ? "text-bad" : "text-ink")}>
            {formatIDR(f.portfolio.netWorth, locale, { compact: true })}
          </dd>
        </div>
      </dl>
      <Button variant="primary" className="mt-auto self-start" icon={<Plus className="size-4" />} onClick={() => quick({ kind: "tx", type: "expense" })}>
        {p.addExpense}
      </Button>
    </>
  );
}

function GoalsPanel() {
  const { t, locale } = useI18n();
  const f = useFinanceData();
  const p = t.dashboard.panels.goals;
  return (
    <>
      <PanelHead id="goals" title={t.landing.modules.items.goals.name} href="/finance?tab=goals" cta={p.open} />
      {f.goalRows.length === 0 ? (
        <p className="text-[13.5px] text-ink-3">{p.empty}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {f.goalRows.map((g) => (
            <li key={g.goal.id} className="rounded-2xl border border-line bg-surface-2/60 p-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-[14px] font-medium text-ink">{g.goal.title}</span>
                <span className="text-[13px] font-semibold text-ink tabular">{Math.round(g.pct * 100)}%</span>
              </div>
              <Meter value={g.pct * 100} max={100} className="mt-2.5" thin />
              <p className="mt-2.5 text-[12.5px] text-ink-2">
                {formatIDR(g.current, locale, { compact: true })} / {formatIDR(g.target, locale, { compact: true })}
              </p>
              {g.reached ? (
                <p className="mt-1 text-[12.5px] text-good">{t.finance.goals.reached}</p>
              ) : g.monthsLeft != null && g.monthsLeft > 0 ? (
                <p className="mt-1 text-[12.5px] text-ink-3">
                  {fmt(t.finance.goals.pace, { amount: formatIDR(g.perMonth, locale, { compact: true }), months: g.monthsLeft })}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function CoachPanel() {
  const { t } = useI18n();
  const router = useRouter();
  const { profile } = useProfile();
  const p = t.dashboard.panels.coach;
  const ask = (prompt: string) => {
    try {
      sessionStorage.setItem(COACH_PROMPT_KEY, prompt);
    } catch {}
    router.push("/coach");
  };
  return (
    <>
      <PanelHead id="coach" title={p.title} href="/coach" cta={p.open} />
      <div className="rounded-2xl rounded-tl-md border border-line bg-surface-2/60 p-4 text-[14px] leading-relaxed text-ink">
        <span className="mb-1 block text-[12px] font-medium text-accent-text">{t.coach.personas[profile.persona].name}</span>
        {t.landing.coach.personas[profile.persona].sample}
      </div>
      <div className="mt-5 flex flex-col gap-2">
        {t.coach.suggestions.map((s) => (
          <button
            key={s}
            onClick={() => ask(s)}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3 text-left text-[13.5px] text-ink-2 transition hover:border-accent/50 hover:bg-accent-soft hover:text-ink"
          >
            {s}
            <ArrowRight className="size-3.5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text" />
          </button>
        ))}
      </div>
    </>
  );
}
