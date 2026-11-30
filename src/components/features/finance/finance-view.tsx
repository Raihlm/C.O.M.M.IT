"use client";

import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Pencil, Plus, Search, Sparkles, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { useQuick } from "@/components/app/quick-actions";
import { COACH_PROMPT_KEY } from "@/components/features/dashboard/dashboard-view";
import { useProfile } from "@/components/providers/data-provider";
import { Chip, Empty, Meter, Segmented, Stat } from "@/components/ui/bits";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { AmountInput, Select } from "@/components/ui/field";
import { useI18n } from "@/lib/prefs";
import type { Account, Goal, Transaction, TxType } from "@/lib/types";
import { useAudit } from "@/lib/audit/use-audit";
import { useFinanceData } from "@/lib/use-domain";
import { cn, fmt, formatDay, formatIDR, formatNumber, groupBy } from "@/lib/utils";
import { AccountEditor, GoalEditor } from "./finance-editors";
import { CapitalSplit, LeakDetector } from "./finance-cards";
import { AllocationBar, DailySpendChart, RankedBars } from "./finance-charts";

type Tab = "overview" | "transactions" | "accounts" | "goals";

export function FinanceView() {
  const { t, locale } = useI18n();
  const f = useFinanceData();
  const quick = useQuick();
  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window === "undefined") return "overview";
    const q = new URLSearchParams(window.location.search).get("tab");
    return q === "transactions" || q === "accounts" || q === "goals" ? q : "overview";
  });
  const [accEd, setAccEd] = useState<{ open: boolean; item: Account | null }>({ open: false, item: null });
  const [goalEd, setGoalEd] = useState<{ open: boolean; item: Goal | null }>({ open: false, item: null });

  if (!f.today) return null;
  const over = f.spentToday > f.budget;
  const statement = over
    ? fmt(t.finance.statement.over, { pct: Math.round(((f.spentToday - f.budget) / Math.max(1, f.budget)) * 100) })
    : fmt(t.finance.statement.under, { amount: formatIDR(f.budget - f.spentToday, locale) });

  return (
    <>
      <PageHeader
        index="05"
        label={t.finance.label}
        title={statement}
        actions={
          <>
            <Button variant="secondary" icon={<ArrowDownLeft className="size-4" />} onClick={() => quick({ kind: "tx", type: "income" })}>
              {t.finance.tx.types.income}
            </Button>
            <Button variant="primary" icon={<ArrowUpRight className="size-4" />} onClick={() => quick({ kind: "tx", type: "expense" })}>
              {t.finance.tx.types.expense}
            </Button>
          </>
        }
      />

      {/* summary — net worth is the one hero figure */}
      <Card className="mb-5 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-2">
          <span className="text-[12.5px] text-ink-2">{t.finance.summary.netWorth}</span>
          <span className={cn("text-[48px] font-semibold leading-none tracking-[-0.035em] sm:text-[56px]", f.portfolio.netWorth < 0 ? "text-bad" : "text-ink")}>
            {formatIDR(f.portfolio.netWorth, locale, { compact: true })}
          </span>
          <span className="text-[12.5px] text-ink-3">
            {t.finance.accounts.assets} {formatIDR(f.portfolio.assets, locale, { compact: true })} · {t.finance.accounts.liabilities}{" "}
            {formatIDR(Math.abs(f.portfolio.debts), locale, { compact: true })}
          </span>
          {f.prices.error && <span className="text-[12px] text-warn">{t.finance.accounts.priceError}</span>}
        </div>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <Stat label={t.finance.summary.income} value={formatIDR(f.totals.income, locale, { compact: true })} />
          <Stat label={t.finance.summary.expense} value={formatIDR(f.totals.expense, locale, { compact: true })} />
          <Stat
            label={t.finance.summary.net}
            value={
              <span className={f.totals.net < 0 ? "text-bad" : f.totals.net > 0 ? "text-good" : undefined}>
                {formatIDR(f.totals.net, locale, { compact: true, sign: true })}
              </span>
            }
          />
          <div className="flex flex-col gap-2">
            <Stat
              label={t.finance.summary.today}
              value={<span className={over ? "text-bad" : undefined}>{formatIDR(f.spentToday, locale, { compact: true })}</span>}
              sub={`/ ${formatIDR(f.budget, locale, { compact: true })}`}
            />
            <Meter value={f.spentToday} max={Math.max(1, f.budget)} tone="auto" thin label={t.finance.summary.today} />
          </div>
        </div>
      </Card>

      <Segmented
        value={tab}
        onChange={setTab}
        className="mb-5 max-w-full overflow-x-auto"
        options={(["overview", "transactions", "accounts", "goals"] as Tab[]).map((v) => ({ value: v, label: t.finance.tabs[v] }))}
      />

      {tab === "overview" && <Overview />}
      {tab === "transactions" && <Transactions />}
      {tab === "accounts" && <Accounts onEdit={(item) => setAccEd({ open: true, item })} />}
      {tab === "goals" && <Goals onEdit={(item) => setGoalEd({ open: true, item })} />}

      <AccountEditor open={accEd.open} account={accEd.item} onClose={() => setAccEd({ open: false, item: null })} />
      <GoalEditor open={goalEd.open} goal={goalEd.item} onClose={() => setGoalEd({ open: false, item: null })} />
    </>
  );
}

/* ───────────── overview ───────────── */
function Overview() {
  const { t, locale } = useI18n();
  const f = useFinanceData();
  const { run: audit } = useAudit();
  const [view, setView] = useState<"chart" | "table">("chart");
  const cat = (k: string) => t.finance.categories[k as keyof typeof t.finance.categories] ?? k;
  const anySpend = f.daily.some((d) => d.amount > 0);

  // Insights.
  const insights: string[] = [];
  const top = f.byCategory[0];
  if (top && f.totals.expense > 0) insights.push(fmt(t.finance.insights.topCategory, { cat: cat(top.category), pct: Math.round((top.amount / f.totals.expense) * 100) }));
  const coffee = f.byCategory.find((c) => c.category === "coffee");
  if (coffee) insights.push(fmt(t.finance.insights.coffee, { n: coffee.count, amount: formatIDR(coffee.amount, locale) }));
  const dayOfMonth = Number(f.today.slice(8, 10));
  const daysInMonth = new Date(Number(f.today.slice(0, 4)), Number(f.today.slice(5, 7)), 0).getDate();
  if (f.totals.expense > 0) {
    const avg = f.totals.expense / Math.max(1, dayOfMonth);
    insights.push(fmt(t.finance.insights.avgDaily, { amount: formatIDR(avg, locale), budget: formatIDR(f.budget, locale) }));
    insights.push(fmt(t.finance.insights.projection, { amount: formatIDR(avg * daysInMonth, locale, { compact: true }) }));
  }
  const last14 = f.daily.slice(-14);
  const overDays = last14.filter((d) => d.amount > f.budget).length;
  if (overDays) insights.push(fmt(t.finance.insights.overDays, { n: overDays, d: last14.length }));
  // Cross-pillar: impulse spending on low-energy days (from the audit engine).
  const lowEnergy = audit?.metrics.lowEnergySpendRatio;
  if (lowEnergy != null && lowEnergy >= 1) insights.push(fmt(t.finance.insights.lowEnergy, { ratio: lowEnergy.toLocaleString(locale === "id" ? "id-ID" : "en-US", { maximumFractionDigits: 1 }) }));

  // Allocation: positive assets, colour follows the account (stable creation order).
  const order = [...f.accounts].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)).map((a) => a.id);
  const assetRows = f.portfolio.rows.filter((r) => r.account.type !== "debt" && r.value > 0).sort((a, b) => b.value - a.value);
  const shown = assetRows.slice(0, 5);
  const rest = assetRows.slice(5).reduce((s, r) => s + r.value, 0);
  const parts = shown.map((r) => ({ key: r.account.id, label: r.account.name, value: r.value, slot: order.indexOf(r.account.id) % 5 }));
  if (rest > 0) parts.push({ key: "other", label: t.finance.overview.other, value: rest, slot: 5 });

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Card className="lg:col-span-2">
        <CardHeader
          title={t.finance.overview.daily}
          action={
            <Segmented
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: "chart", label: t.common.chart },
                { value: "table", label: t.common.table },
              ]}
            />
          }
        />
        {!anySpend ? (
          <Empty>{t.finance.overview.noData}</Empty>
        ) : view === "chart" ? (
          <DailySpendChart data={f.daily} budget={f.budget} />
        ) : (
          <div className="max-h-[260px] overflow-y-auto">
            <table className="w-full text-[13px]">
              <thead className="sticky top-0 bg-surface text-left text-ink-3">
                <tr>
                  <th className="py-2 font-medium">{t.finance.overview.day}</th>
                  <th className="py-2 text-right font-medium">{t.finance.overview.amount}</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {[...f.daily].reverse().map((d) => (
                  <tr key={d.key} className="border-t border-line">
                    <td className="py-1.5 text-ink-2">{formatDay(d.key, locale, "EEE, d MMM")}</td>
                    <td className={cn("py-1.5 text-right", d.amount > f.budget ? "font-medium text-ink" : "text-ink-2")}>{formatIDR(d.amount, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="flex min-w-0 flex-col gap-5">
        <LeakDetector />
        <Card>
          <CardHeader title={t.finance.overview.categories} />
          {f.byCategory.length === 0 ? (
            <Empty>{t.finance.overview.noData}</Empty>
          ) : (
            <RankedBars rows={f.byCategory.slice(0, 8).map((c) => ({ key: c.category, label: cat(c.category), amount: c.amount, count: c.count }))} total={f.totals.expense} />
          )}
        </Card>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <CapitalSplit />
        <Card>
          <CardHeader title={t.finance.overview.allocation} />
          {parts.length === 0 ? <Empty>{t.finance.overview.noAssets}</Empty> : <AllocationBar parts={parts} />}
        </Card>
        <Card>
          <CardHeader title={t.finance.overview.insights} icon={<Sparkles className="size-4 text-accent-text" />} />
          {insights.length === 0 ? (
            <p className="text-[13px] text-ink-3">{t.finance.overview.noData}</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {insights.map((s) => (
                <li key={s} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
                  {s}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ───────────── transactions ───────────── */
function Transactions() {
  const { t, locale } = useI18n();
  const f = useFinanceData();
  const quick = useQuick();
  const [type, setType] = useState<"" | TxType>("");
  const [q, setQ] = useState("");
  const cat = (k: string) => t.finance.categories[k as keyof typeof t.finance.categories] ?? k;
  const accName = (id?: string | null) => f.accounts.find((a) => a.id === id)?.name;
  const list = f.txs.filter(
    (x) => (!type || x.type === type) && (!q || `${x.note ?? ""} ${cat(x.category)} ${accName(x.accountId) ?? ""}`.toLowerCase().includes(q.toLowerCase())),
  );
  const byDate = groupBy(list.slice(0, 300), (x) => x.date);
  const dates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));
  const Icon = ({ tx }: { tx: Transaction }) =>
    tx.type === "income" ? <ArrowDownLeft className="size-4 text-good" /> : tx.type === "transfer" ? <ArrowLeftRight className="size-4 text-ink-2" /> : <ArrowUpRight className="size-4 text-ink-2" />;

  return (
    <Card>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.common.search}
            className="h-10 w-full rounded-full border border-line bg-surface-2 pl-10 pr-4 text-[13.5px] text-ink outline-none placeholder:text-ink-3 focus:border-accent/60"
          />
        </div>
        <div className="w-full sm:w-44">
          <Select value={type} onChange={(e) => setType(e.target.value as "" | TxType)} className="h-10 text-[13px]" aria-label={t.finance.tx.allTypes}>
            <option value="">{t.finance.tx.allTypes}</option>
            {(["expense", "income", "transfer"] as TxType[]).map((v) => (
              <option key={v} value={v}>
                {t.finance.tx.types[v]}
              </option>
            ))}
          </Select>
        </div>
        <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => quick({ kind: "tx", type: "expense" })}>
          {t.finance.tx.add}
        </Button>
      </div>
      {dates.length === 0 ? (
        <Empty icon={<Wallet className="size-4" />}>{t.finance.tx.empty}</Empty>
      ) : (
        <div className="flex min-w-0 flex-col gap-5">
          {dates.map((d) => {
            const dayExpense = byDate[d].filter((x) => x.type === "expense").reduce((s, x) => s + x.amount, 0);
            return (
              <section key={d}>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="micro text-ink-3">{formatDay(d, locale, "EEEE, d MMM")}</span>
                  {dayExpense > 0 && <span className="text-[12px] text-ink-3 tabular">−{formatIDR(dayExpense, locale)}</span>}
                </div>
                <ul className="divide-y divide-line rounded-2xl border border-line">
                  {byDate[d].map((x) => (
                    <li key={x.id}>
                      <button onClick={() => quick({ kind: "tx", tx: x })} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/60">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-3">
                          <Icon tx={x} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] text-ink">{x.note || cat(x.category)}</span>
                          <span className="block truncate text-[12px] text-ink-3">
                            {cat(x.category)}
                            {accName(x.accountId) ? ` · ${accName(x.accountId)}` : ""}
                            {x.type === "transfer" && accName(x.toAccountId) ? ` → ${accName(x.toAccountId)}` : ""}
                          </span>
                        </span>
                        <span className={cn("shrink-0 text-[14px] font-medium tabular", x.type === "income" ? "text-good" : "text-ink")}>
                          {x.type === "income" ? "+" : x.type === "expense" ? "−" : ""}
                          {formatIDR(x.amount, locale)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </Card>
  );
}

/* ───────────── accounts ───────────── */
function Accounts({ onEdit }: { onEdit: (a: Account | null) => void }) {
  const { t, locale } = useI18n();
  const f = useFinanceData();
  const a = t.finance.accounts;
  const assets = f.portfolio.rows.filter((r) => r.account.type !== "debt");
  const debts = f.portfolio.rows.filter((r) => r.account.type === "debt");

  const Row = ({ r }: { r: (typeof f.portfolio.rows)[number] }) => {
    const debt = r.account.type === "debt";
    const original = r.account.originalDebt ?? Math.abs(r.account.openingBalance);
    const owed = Math.max(0, -r.value);
    const paidPct = original > 0 ? Math.round(((original - owed) / original) * 100) : 0;
    return (
      <li className="rounded-2xl border border-line p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[14.5px] font-medium text-ink">{r.account.name}</p>
            <p className="text-[12px] text-ink-3">{a.types[r.account.type]}</p>
          </div>
          <div className="flex items-center gap-1">
            <span className={cn("text-[16px] font-semibold tracking-tight tabular", r.value < 0 ? "text-bad" : "text-ink")}>{formatIDR(r.value, locale)}</span>
            <IconButton size="sm" label={a.edit} onClick={() => onEdit(r.account)}>
              <Pencil className="size-3.5" />
            </IconButton>
          </div>
        </div>
        {r.account.type === "crypto" && (r.account.holdings?.length ?? 0) > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {r.account.holdings!.map((h) => (
              <Chip key={h.symbol}>
                {formatNumber(h.qty, locale, 8)} {h.symbol}
              </Chip>
            ))}
            {r.live && (
              <span className={cn("text-[12px] tabular", r.value - r.recorded >= 0 ? "text-good" : "text-bad")}>
                {a.pnl}: {formatIDR(r.value - r.recorded, locale, { compact: true, sign: true })}
              </span>
            )}
          </div>
        )}
        {debt && original > 0 && (
          <div className="mt-3">
            <Meter value={paidPct} max={100} thin tone="good" label={fmt(a.paid, { pct: paidPct })} />
            <p className="mt-1.5 text-[12px] text-ink-3">
              {fmt(a.paid, { pct: paidPct })} · {a.originalDebt}: {formatIDR(original, locale, { compact: true })}
            </p>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader
          title={a.assets}
          action={
            <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => onEdit(null)}>
              {a.add}
            </Button>
          }
        />
        {assets.length === 0 ? (
          <Empty>{a.empty}</Empty>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {assets.map((r) => (
              <Row key={r.account.id} r={r} />
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardHeader title={a.liabilities} />
        {debts.length === 0 ? (
          <Empty>{a.empty}</Empty>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {debts.map((r) => (
              <Row key={r.account.id} r={r} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ───────────── goals ───────────── */
function Goals({ onEdit }: { onEdit: (g: Goal | null) => void }) {
  const { t, locale } = useI18n();
  const f = useFinanceData();
  const { profile, updateProfile } = useProfile();
  const router = useRouter();
  const g = t.finance.goals;
  const [budget, setBudget] = useState<number | null>(profile.dailyBudget);
  const [budgetSynced, setBudgetSynced] = useState(profile.dailyBudget);
  if (profile.dailyBudget !== budgetSynced) {
    setBudgetSynced(profile.dailyBudget);
    setBudget(profile.dailyBudget);
  }

  const ask = (goal: Goal) => {
    try {
      sessionStorage.setItem(
        COACH_PROMPT_KEY,
        fmt(g.askPrompt, { title: goal.title, target: formatIDR(goal.target, locale), deadline: goal.deadline ? formatDay(goal.deadline, locale, "d MMM yyyy") : "—" }),
      );
    } catch {}
    router.push("/coach");
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader
          title={t.finance.tabs.goals}
          action={
            <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => onEdit(null)}>
              {g.add}
            </Button>
          }
        />
        {f.goalRows.length === 0 ? (
          <Empty>{g.empty}</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {f.goalRows.map((row) => (
              <li key={row.goal.id} className="rounded-2xl border border-line p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Chip tone="outline">{g.kinds[row.goal.kind]}</Chip>
                    <p className="mt-2 text-[17px] font-semibold tracking-tight text-ink">{row.goal.title}</p>
                    {row.goal.deadline && <p className="text-[12px] text-ink-3">{g.deadline}: {formatDay(row.goal.deadline, locale, "d MMM yyyy")}</p>}
                  </div>
                  <IconButton size="sm" label={g.edit} onClick={() => onEdit(row.goal)}>
                    <Pencil className="size-3.5" />
                  </IconButton>
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-3">
                  <span className="text-[13px] text-ink-2 tabular">
                    {formatIDR(row.current, locale, { compact: true })} / {formatIDR(row.target, locale, { compact: true })}
                  </span>
                  <span className="text-[20px] font-semibold tracking-tight text-ink tabular">{Math.round(row.pct * 100)}%</span>
                </div>
                <Meter value={row.pct * 100} max={100} className="mt-2" label={row.goal.title} />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className={cn("text-[12.5px]", row.reached ? "text-good" : row.overdue ? "text-bad" : "text-ink-2")}>
                    {row.reached
                      ? g.reached
                      : row.overdue
                        ? g.overdue
                        : row.monthsLeft
                          ? fmt(g.pace, { amount: formatIDR(row.perMonth, locale, { compact: true }), months: row.monthsLeft })
                          : ""}
                  </span>
                  <Button size="sm" variant="ghost" icon={<Sparkles className="size-3.5 text-accent-text" />} onClick={() => ask(row.goal)}>
                    {g.ask}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <CardHeader title={t.finance.budget.title} />
        <div className="flex flex-col gap-3">
          <AmountInput value={budget} onChange={setBudget} />
          <Button
            variant="primary"
            className="self-start"
            disabled={!budget || budget === profile.dailyBudget}
            onClick={() => budget && updateProfile({ dailyBudget: budget })}
          >
            {t.common.save}
          </Button>
        </div>
      </Card>
    </div>
  );
}
