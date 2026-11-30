"use client";

import { ShieldAlert, ShieldCheck, Droplets } from "lucide-react";
import { motion } from "motion/react";
import { Empty } from "@/components/ui/bits";
import { Card, CardHeader } from "@/components/ui/card";
import { isRiskAccount, isWant } from "@/lib/audit/input";
import { useI18n } from "@/lib/prefs";
import { useFinanceData } from "@/lib/use-domain";
import { cn, fmt, formatDay, formatIDR } from "@/lib/utils";
import { RankedBars } from "./finance-charts";

/** Daily leak detector — discretionary “wants” this month. */
export function LeakDetector() {
  const { t, locale } = useI18n();
  const f = useFinanceData();
  const l = t.finance.leaks;
  const cat = (k: string) => t.finance.categories[k as keyof typeof t.finance.categories] ?? k;

  const monthExpenses = f.txs.filter((x) => x.type === "expense" && x.date.startsWith(f.month));
  const wants = monthExpenses.filter(isWant);
  const total = wants.reduce((s, x) => s + x.amount, 0);
  const share = f.totals.expense > 0 ? total / f.totals.expense : 0;
  const byCat = new Map<string, { amount: number; count: number }>();
  for (const w of wants) {
    const cur = byCat.get(w.category) ?? { amount: 0, count: 0 };
    cur.amount += w.amount;
    cur.count += 1;
    byCat.set(w.category, cur);
  }
  const rows = [...byCat.entries()].sort((a, b) => b[1].amount - a[1].amount).slice(0, 4);
  const biggest = [...wants].sort((a, b) => b.amount - a.amount).slice(0, 3);
  const pricey = monthExpenses.filter((x) => x.category === "food" && x.amount >= 50_000).length;
  const perDay = new Map<string, number>();
  for (const x of monthExpenses) perDay.set(x.date, (perDay.get(x.date) ?? 0) + x.amount);
  const over100 = [...perDay.values()].filter((v) => v > 100_000).length;

  return (
    <Card>
      <CardHeader title={l.title} description={l.desc} icon={<Droplets className="size-4 text-accent-text" />} />
      {wants.length === 0 ? (
        <Empty>{l.none}</Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <div>
              <div className={cn("text-[30px] font-semibold leading-none tracking-tight", share >= 0.4 ? "text-bad" : "text-ink")}>
                {formatIDR(total, locale, { compact: true })}
              </div>
              <div className="mt-1 text-[12.5px] text-ink-2">{fmt(l.share, { pct: Math.round(share * 100) })}</div>
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 pb-0.5 text-[12.5px] text-ink-2">
              <li>{fmt(l.count, { n: wants.length })}</li>
              <li>{fmt(l.pricey, { n: pricey })}</li>
              <li>{fmt(l.over100, { n: over100 })}</li>
            </ul>
          </div>
          <div className="mt-5">
            <RankedBars rows={rows.map(([k, v]) => ({ key: k, label: cat(k), amount: v.amount, count: v.count }))} total={total} />
          </div>
          <p className="micro mb-2 mt-5 text-ink-3">{l.top}</p>
          <ul className="flex flex-col divide-y divide-line">
            {biggest.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                <span className="min-w-0 truncate text-ink-2">
                  {x.note || cat(x.category)} <span className="text-ink-3">· {formatDay(x.date, locale, "d MMM")}</span>
                </span>
                <span className="shrink-0 text-ink tabular">{formatIDR(x.amount, locale)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

/** Liquid vs high-risk capital with the user's allocation rule and FOMO warning. */
export function CapitalSplit() {
  const { t, locale } = useI18n();
  const f = useFinanceData();
  const c = t.finance.capital;
  const limit = f.maxRiskPct;
  let liquid = 0;
  let risk = 0;
  for (const r of f.portfolio.rows) {
    if (r.account.type === "debt" || r.value <= 0) continue;
    if (isRiskAccount(r.account)) risk += r.value;
    else liquid += r.value;
  }
  const total = liquid + risk;
  const pct = total > 0 ? Math.round((risk / total) * 100) : 0;
  const over = total > 0 && pct > limit;

  return (
    <Card>
      <CardHeader title={c.title} icon={over ? <ShieldAlert className="size-4 text-warn" /> : <ShieldCheck className="size-4 text-good" />} />
      {total <= 0 ? (
        <Empty>{t.finance.overview.noAssets}</Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <div className="text-[12.5px] text-ink-2">{c.liquid}</div>
              <div className="mt-1 text-[24px] font-semibold leading-none tracking-tight text-ink tabular">{formatIDR(liquid, locale, { compact: true })}</div>
              <div className="mt-1 text-[12px] text-ink-3 tabular">{100 - pct}%</div>
            </div>
            <div className="min-w-0 text-right">
              <div className="text-[12.5px] text-ink-2">{c.risk}</div>
              <div className={cn("mt-1 text-[24px] font-semibold leading-none tracking-tight tabular", over ? "text-bad" : "text-ink")}>
                {formatIDR(risk, locale, { compact: true })}
              </div>
              <div className="mt-1 text-[12px] text-ink-3 tabular">{pct}%</div>
            </div>
          </div>
          <RiskGauge pct={pct} limit={limit} over={over} label={c.risk} limitLabel={fmt(c.limit, { pct: limit })} />
          <p
            role={over ? "alert" : undefined}
            className={cn(
              "mt-4 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[13px] leading-relaxed",
              over ? "border-warn/40 bg-warn/10 text-ink" : "border-good/30 bg-good/8 text-ink",
            )}
          >
            {over ? <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warn" /> : <ShieldCheck className="mt-0.5 size-4 shrink-0 text-good" />}
            {over ? fmt(c.over, { pct, limit }) : fmt(c.ok, { pct })}
          </p>
          <p className="micro mb-2 mt-5 text-ink-3">{c.rulesTitle}</p>
          <ol className="flex flex-col gap-1.5 text-[13px] text-ink-2">
            {c.rules.map((rule, i) => (
              <li key={rule} className="flex gap-2.5">
                <span className="font-mono text-[11px] text-ink-3">0{i + 1}</span>
                {rule}
              </li>
            ))}
          </ol>
        </>
      )}
    </Card>
  );
}

/** One bar for the whole capital base: the filled part is the high-risk share, the tick is the user's limit. */
function RiskGauge({ pct, limit, over, label, limitLabel }: { pct: number; limit: number; over: boolean; label: string; limitLabel: string }) {
  const at = Math.max(0, Math.min(100, limit));
  const align = at < 15 ? "translate-x-0" : at > 85 ? "-translate-x-full" : "-translate-x-1/2";
  return (
    <div className="relative mt-5 pt-6">
      <span className={cn("absolute top-0 whitespace-nowrap text-[11.5px] text-ink-2 tabular", align)} style={{ left: `${at}%` }}>
        {limitLabel}
      </span>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="relative h-2.5 w-full overflow-hidden rounded-full bg-track"
      >
        <motion.div
          className={cn("absolute inset-y-0 left-0 rounded-full", over ? "bg-bad" : "bg-accent")}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 120, damping: 24 }}
        />
      </div>
      <span aria-hidden className="absolute bottom-[-4px] top-[19px] w-[2px] -translate-x-1/2 rounded-full bg-ink" style={{ left: `${at}%` }} />
    </div>
  );
}
